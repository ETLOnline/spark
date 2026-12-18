import { SQL, sql } from "drizzle-orm"
import moment from "moment-timezone"
import { db } from "../../.."
import {
  RawTotal,
  RawMentorTotalsRow,
  RawSessionsRow,
  RawMentorRankingRow
} from "@/src/types/Reporting/raw-rows.reporting-types"
import { RANKING_LIMIT } from "../constants"
import { permissions } from "@/src/utils/constants"

/**
 * A "mentor" is any enabled user holding a role that grants the
 * mentorship.add_availibility permission — the standalone "Mentor" role was
 * removed, so mentors are now (primarily) Industry Professionals with
 * mentorship enabled. Same rule as GetMentors/GetMentorsList
 * (db/data-access/mentor/query.ts, via getRoleIdsWithPermission), so these
 * KPIs agree with the admin Mentors list. Written as EXISTS so a user with
 * several qualifying roles is counted once, and so revoking/granting the
 * permission is reflected on the next read.
 */
const isMentorUser = (userIdColumn: SQL) => sql`
  exists (
    select 1
    from user_roles ur
    inner join role_permissions rp on rp.role_id = ur.role_id
    inner join permissions perm on perm.id = rp.permission_id
    where ur.user_id = ${userIdColumn}
      and perm.namespace = 'mentorship'
      and perm.action = ${permissions.mentorship.addAvailability}
  )
`

/**
 * total/active/verified describe MENTOR USERS (see isMentorUser above), not
 * sessions. `active` = profile.is_mentor_active, which has NO recency logic
 * — it's true once title+company are filled and the mentor has EVER added
 * >=1 availability slot, with no date check, so a mentor dormant for a year
 * can still read as "active" here.
 */
export async function GetMentorTotalsRaw(): Promise<RawMentorTotalsRow> {
  const rows = await db.execute(sql`
    select
      count(*) as total,
      count(*) filter (where p.is_mentor_active = true) as active,
      count(*) filter (where p.verified = true) as verified
    from users u
    left join profile p on p.user_id = u.unique_id
    where u.disabled = false
      and ${isMentorUser(sql.raw("u.unique_id"))}
  `)
  return rows[0] as unknown as RawMentorTotalsRow
}

/**
 * "Completed" is not a session_requests.status value — nothing ever writes
 * it. Computed live here, straight from session_requests +
 * mentorship_feedback, using the exact same condition as the admin Completed
 * Sessions list (buildSessionCompletedCondition in
 * db/data-access/mentor/query.ts): status=accepted AND mentor confirmed
 * attendance AND both mentor and mentee submitted feedback. Deliberately NOT
 * sourced from profile.total_completed_sessions (a separately-maintained
 * counter) — two independent mechanisms computing the same thing is exactly
 * what let this KPI and the live list disagree before. Every other field
 * here now derives from the same single condition too, so
 * total == pending + overdue + completed + rejected exactly, by construction.
 *
 * "Overdue" = accepted, not completed, and its end (session_date + end_time)
 * has passed — same rule as buildSessionOverdueCondition in
 * db/data-access/mentor/query.ts. Times are naive local strings, so "now" is
 * the app server's local time, passed in rather than the DB's now(). Overdue
 * sessions are excluded from "pending".
 */
export async function GetMentorSessionTotalsRaw(): Promise<RawSessionsRow> {
  const now = moment().format("YYYY-MM-DD HH:mm:ss")
  const rows = await db.execute(sql`
    select
      count(*) as total,
      count(*) filter (where sr.status = 'rejected') as rejected,
      count(*) filter (where sr.status != 'rejected' and completed.is_completed) as completed,
      count(*) filter (
        where sr.status = 'accepted'
          and not completed.is_completed
          and (sr.session_date || ' ' || sr.end_time)::timestamp < ${now}::timestamp
      ) as overdue,
      count(*) filter (
        where sr.status != 'rejected'
          and not completed.is_completed
          and not (
            sr.status = 'accepted'
            and (sr.session_date || ' ' || sr.end_time)::timestamp < ${now}::timestamp
          )
      ) as pending
    from session_requests sr
    cross join lateral (
      select
        sr.status = 'accepted'
          and (sr.attendee_confirmations ? sr.mentor_id)
          and exists (
            select 1 from mentorship_feedback mf
            where mf.session_request_id = sr.id
              and mf.submitted_by = sr.mentor_id
          )
          and exists (
            select 1 from mentorship_feedback mf
            where mf.session_request_id = sr.id
              and mf.submitted_by = sr.mentee_id
          ) as is_completed
    ) completed
  `)
  return rows[0] as unknown as RawSessionsRow
}

/**
 * Engaged mentees: unique users with at least one completed session as mentee,
 * each counted once. Same completed condition as GetMentorSessionTotalsRaw
 * above, and same population as the live GetEngagedMenteesList
 * (db/data-access/mentor/query.ts) behind the card's drill-down list.
 */
export async function GetEngagedMenteesTotalRaw(): Promise<RawTotal> {
  const rows = await db.execute(sql`
    select count(distinct sr.mentee_id) as total
    from session_requests sr
    where sr.status = 'accepted'
      and (sr.attendee_confirmations ? sr.mentor_id)
      and exists (
        select 1 from mentorship_feedback mf
        where mf.session_request_id = sr.id
          and mf.submitted_by = sr.mentor_id
      )
      and exists (
        select 1 from mentorship_feedback mf
        where mf.session_request_id = sr.id
          and mf.submitted_by = sr.mentee_id
      )
  `)
  return rows[0] as unknown as RawTotal
}

/**
 * Ranked by sessions_completed ("delivered"). This does NOT come from
 * session_requests.status — that column's real values are pending/accepted/
 * rejected/resubmitted/slot_suggested; 'completed' is never written there.
 * "Delivered" is computed live, same condition as GetMentorSessionTotalsRaw
 * (above) and the admin Completed Sessions list (buildSessionCompletedCondition
 * in db/data-access/mentor/query.ts): status=accepted AND mentor confirmed
 * attendance AND both mentor and mentee submitted feedback. Mentors with zero
 * completed sessions are excluded entirely, not just ranked last.
 */
export async function GetMentorRankingRaw(): Promise<RawMentorRankingRow[]> {
  const rows = await db.execute(sql`
    select
      u.unique_id as user_id,
      u.first_name,
      u.last_name,
      u.email,
      coalesce(s.total, 0) as sessions_total,
      coalesce(s.completed, 0) as sessions_completed,
      coalesce(s.rejected, 0) as sessions_rejected,
      coalesce(f.total, 0) as feedback_total
    from users u
    left join lateral (
      select
        count(*) as total,
        count(*) filter (where status = 'rejected') as rejected,
        count(*) filter (
          where status = 'accepted'
            and (attendee_confirmations ? mentor_id)
            and exists (
              select 1 from mentorship_feedback mf
              where mf.session_request_id = sr.id and mf.submitted_by = sr.mentor_id
            )
            and exists (
              select 1 from mentorship_feedback mf
              where mf.session_request_id = sr.id and mf.submitted_by = sr.mentee_id
            )
        ) as completed
      from session_requests sr
      where sr.mentor_id = u.unique_id
    ) s on true
    -- "addressed to" this mentor, per mentorship_feedback.recipient_id
    -- (null recipient_id = group-wide feedback, not attributable here).
    left join lateral (
      select count(*) as total
      from mentorship_feedback mf
      where mf.recipient_id = u.unique_id
    ) f on true
    where u.disabled = false
      and ${isMentorUser(sql.raw("u.unique_id"))}
      and coalesce(s.completed, 0) > 0
    order by coalesce(s.completed, 0) desc
    limit ${RANKING_LIMIT}
  `)
  return rows as unknown as RawMentorRankingRow[]
}

import { AddToQueue } from "@/src/services/queue/addToQueue"
import { NotificationEvent } from "@/src/services/notify/types/events"
import { createAbsoluteUrl, getSiteLogoUrl } from "@/src/utils/clientHelper"
import { getSpaceBasePath } from "@/src/utils/helpers"
import moment from "moment-timezone"
import { DEFAULT_TIMEZONE } from "@/src/utils/constants"
import { ClaimSessionsDueForReminder } from "@/src/db/data-access/mentor/query"
import { parseUtcStorage } from "@/src/utils/timezone"
import { toEndMins, toMins } from "@/src/utils/time"
import { formatDuration } from "@/src/components/Dashboard/profile/mentor-calendar/mentorCalendarUtils"

// Deliberately NOT a "use server" module: exported functions there become
// browser-callable server actions, and this one sends emails to whoever it
// is given. It is only meant to be called by the session-reminder cron.

export type ReminderSession = Awaited<
  ReturnType<typeof ClaimSessionsDueForReminder>
>[number]

type ReminderUser = NonNullable<ReminderSession["mentor"]>

const fullName = (user: ReminderUser) =>
  `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim() || user.email

/**
 * Group the claimed rows into sessions: a group session is one
 * session_requests row per mentee (same mentor, slot, date and start time —
 * the grouping GetSessionRequestsBySlot uses); every other row is its own.
 */
const groupIntoSessions = (rows: ReminderSession[]) => {
  const sessions = new Map<string, ReminderSession[]>()
  for (const row of rows) {
    const key =
      row.session_type === "group" && row.availability_slot_id
        ? `g|${row.mentor_id}|${row.availability_slot_id}|${row.session_date}|${row.start_time}`
        : `r|${row.id}`
    sessions.set(key, [...(sessions.get(key) ?? []), row])
  }
  return [...sessions.values()]
}

/**
 * Queues the reminder email for every session claimed by
 * ClaimSessionsDueForReminder: one email to each mentee, and ONE to the
 * mentor per session (not one per mentee of a group). Each recipient sees
 * the date/time in their own profile.timezone. Returns how many emails were
 * queued / failed; one failure doesn't stop the rest.
 */
export async function notifySessionReminders(rows: ReminderSession[]) {
  const logoUrl = getSiteLogoUrl()
  const jobs: Promise<unknown>[] = []

  for (const sessionRows of groupIntoSessions(rows)) {
    const rep = sessionRows[0]
    if (!rep.mentor || !rep.start_at) continue

    const mentees = sessionRows.flatMap((r) => (r.mentee ? [r.mentee] : []))
    if (mentees.length === 0) continue

    const isGroup = rep.session_type === "group"
    const start = parseUtcStorage(rep.start_at)
    // end_at is filled together with start_at; fall back to the legacy
    // wall-clock times (midnight-safe) only to work out the duration.
    const end = rep.end_at
      ? parseUtcStorage(rep.end_at)
      : start
          .clone()
          .add(
            toEndMins(rep.end_time, rep.start_time) - toMins(rep.start_time),
            "minutes"
          )

    // Group without a space: a neutral title, not one mentee's own topic
    const sessionTitle = isGroup
      ? (rep.space?.space_name ?? "Group session")
      : rep.topic
    const sessionLink = createAbsoluteUrl(
      rep.space
        ? // mentorship session spaces are always independent (no channel)
          getSpaceBasePath(null, rep.space.space_slug)
        : "/profile/engagements"
    )

    // Real time left until the start (the cron runs every 15 minutes, so a
    // session can be picked anywhere from 15 down to 1 minute before).
    const minutesLeft = Math.max(
      1,
      Math.ceil(start.diff(moment.utc(), "minutes", true))
    )

    const shared = {
      logoUrl,
      startsIn: `${minutesLeft} minute${minutesLeft === 1 ? "" : "s"}`,
      sessionTitle,
      mentorName: fullName(rep.mentor),
      menteeLabel: mentees.length > 1 ? "Mentees" : "Mentee",
      menteeNames: mentees.map(fullName).join(", "),
      duration: formatDuration(end.diff(start, "minutes")),
      sessionLink
    }

    // Mentor once per session, then every mentee
    for (const recipient of [rep.mentor, ...mentees]) {
      const timezone = recipient.profile?.timezone || DEFAULT_TIMEZONE
      const localStart = start.clone().tz(timezone)
      const localEnd = end.clone().tz(timezone)

      jobs.push(
        AddToQueue({
          sendingTo: [recipient.email],
          event: NotificationEvent.SESSION_REMINDER,
          payload: {
            ...shared,
            recipientName: fullName(recipient),
            sessionDate: localStart.format("dddd, MMM D, YYYY"),
            sessionTime: `${localStart.format("h:mm A")} – ${localEnd.format("h:mm A")}`,
            timezone
          },
          withData: true
        })
      )
    }
  }

  const results = await Promise.allSettled(jobs)
  const failed = results.filter((r) => r.status === "rejected")
  failed.forEach((r) =>
    console.error(
      "Failed to queue session reminder:",
      (r as PromiseRejectedResult).reason
    )
  )

  return { queued: results.length - failed.length, failed: failed.length }
}

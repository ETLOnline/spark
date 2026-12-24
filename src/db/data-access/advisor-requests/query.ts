import { and, desc, eq, inArray, sql } from "drizzle-orm"
import { db } from "../.."
import {
  advisorRequestsTable,
  InsertAdvisorRequest,
  SelectUser
} from "../../schema"
import { AdvisorRequestStatus } from "@/src/types/AdvisorRequest/AdvisorRequest"
import { getStudentRequestStatus } from "@/src/utils/advisorRequest"

// Creates a new advisor request row in the database. This is called when a user requests an advisor for their FYP.
export const CreateAdvisorRequest = async (data: InsertAdvisorRequest) => {
  try {
    return await db.insert(advisorRequestsTable).values(data).returning()
  } catch (e: any) {
    throw new Error(e.message)
  }
}

// Fetches the most recently submitted advisor request for a space, including its domain and proposal file.
export const GetLatestAdvisorRequestForSpace = async (spaceId: string) => {
  const request = await db.query.advisorRequestsTable.findFirst({
    where: eq(advisorRequestsTable.space_id, spaceId),
    with: { domain: true, proposalFile: true },
    orderBy: [desc(advisorRequestsTable.created_at)]
  })

  return request ?? null
}

// Fetches the advisor request for a given space that still blocks a new
// request from being submitted (i.e. not rejected or expired). Returns null
// if no such request exists.
export const GetActiveAdvisorRequestForSpace = async (spaceId: string) => {
  const request = await GetLatestAdvisorRequestForSpace(spaceId)
  if (!request) return null
  const status = getStudentRequestStatus(request)
  return status === AdvisorRequestStatus.REJECTED ||
    status === AdvisorRequestStatus.EXPIRED
    ? null
    : request
}

export const GetAdvisorRequestById = async (requestId: string) => {
  const request = await db.query.advisorRequestsTable.findFirst({
    where: eq(advisorRequestsTable.id, requestId),
    with: {
      space: { with: { channel: true } },
      requester: true,
      domain: true,
      proposalFile: true
    }
  })

  return request ?? null
}

export const GetAdvisorRequestsForAdvisor = async (advisorId: string) => {
  return await db.query.advisorRequestsTable.findMany({
    where: sql`${advisorRequestsTable.advisor_ids} @> ${JSON.stringify([advisorId])}::jsonb`,
    with: {
      requester: true,
      domain: true,
      proposalFile: true
    },
    orderBy: [desc(advisorRequestsTable.created_at)]
  })
}

// Accepts a request only while it can still be accepted: it is awaiting
// approval, its deadline hasn't passed (the expire cron may not have run yet,
// so the stored status alone isn't enough), and it is still the space's
// latest request (once a request is expired/rejected the space can raise a new
// one, and the old one must not be accepted after that). Returns null when the
// request can't be accepted.
export const AcceptAdvisorRequest = async (
  requestId: string,
  advisorId: string
) => {
  const [request] = await db
    .update(advisorRequestsTable)
    .set({ status: AdvisorRequestStatus.ACCEPTED, accepted_by: advisorId })
    .where(
      and(
        eq(advisorRequestsTable.id, requestId),
        eq(advisorRequestsTable.status, AdvisorRequestStatus.AWAITING_APPROVAL),
        sql`${advisorRequestsTable.expiry_date}::timestamptz > now()`,
        sql`not exists (
          select 1
          from advisor_requests newer
          where newer.space_id = ${advisorRequestsTable.space_id}
            and newer.created_at::timestamptz > ${advisorRequestsTable.created_at}::timestamptz
        )`
      )
    )
    .returning()

  return request ?? null
}

export const RejectAdvisorRequest = async (
  requestId: string,
  advisorId: string,
  reason: string
) => {
  const request = await db.query.advisorRequestsTable.findFirst({
    where: eq(advisorRequestsTable.id, requestId)
  })
  if (!request) return null

  const rejectedBy = [
    ...(request.rejected_by ?? []),
    { advisor_id: advisorId, reason }
  ]
  const advisorIds = request.advisor_ids ?? []
  const isLastAdvisor = rejectedBy.length >= advisorIds.length

  const [updated] = await db
    .update(advisorRequestsTable)
    .set({
      rejected_by: rejectedBy,
      ...(isLastAdvisor && { status: AdvisorRequestStatus.REJECTED })
    })
    .where(eq(advisorRequestsTable.id, requestId))
    .returning()

  return updated ?? null
}

export const GetRecentPendingAdvisorRequests = async () => {
  try {
    const recentRequests = await db.query.advisorRequestsTable.findMany({
      where: and(eq(advisorRequestsTable.status, AdvisorRequestStatus.PENDING)),
      with: {
        domain: true,
        requester: true,
        space: { with: { channel: true } }
      }
    })

    return recentRequests
  } catch (e: any) {
    throw new Error(e.message)
  }
}

export const GetEligibleAdvisorsForDomain = async (
  domainTagId: number,
  namespace: string,
  action: string
) => {
  // distinct on: an advisor reachable through several roles, duplicate
  // user_roles / role_permissions rows or a repeated domain tag must still be
  // returned once, or they get routed (and notified) multiple times.
  const res = await db.execute(
    sql`
    select distinct on (u.unique_id) u.*
    from permissions p
    inner join role_permissions rp
    on rp.permission_id = p.id
    inner join user_roles ur
    on ur.role_id = rp.role_id
    inner join users u
    on u.unique_id = ur.user_id
    inner join user_tags ut
    on ut.user_id = ur.user_id
    inner join profile pr
    on pr.user_id = u.unique_id and pr.provide_advisory = true
    where p.namespace = ${namespace} and p.action = ${action} and ut.tag_id = ${domainTagId}
  `
  )

  return res as unknown as SelectUser[]
}

export const AddAdvisorsInRequest = async (
  requestId: string,
  advisorIds: string[]
) => {
  try {
    const res = await db
      .update(advisorRequestsTable)
      .set({
        advisor_ids: [...new Set(advisorIds)]
      })
      .where(eq(advisorRequestsTable.id, requestId))
      .returning()

    return res
  } catch (e: any) {
    throw new Error(e.message)
  }
}

export const ExpireOverdueAdvisorRequests = async () => {
  try {
    const overdue = await db.query.advisorRequestsTable.findMany({
      where: and(
        inArray(advisorRequestsTable.status, [
          AdvisorRequestStatus.PENDING,
          AdvisorRequestStatus.AWAITING_APPROVAL
        ]),
        sql`${advisorRequestsTable.expiry_date}::timestamptz < now()`
      ),
      with: { space: { with: { channel: true } } }
    })

    if (overdue.length === 0) return []

    await db
      .update(advisorRequestsTable)
      .set({ status: AdvisorRequestStatus.EXPIRED })
      .where(
        inArray(
          advisorRequestsTable.id,
          overdue.map((r) => r.id)
        )
      )

    return overdue
  } catch (e: any) {
    throw new Error(e.message)
  }
}

export const UpdateRequestStatus = async (
  requestId: string,
  status: AdvisorRequestStatus
) => {
  try {
    const res = await db
      .update(advisorRequestsTable)
      .set({
        status: status
      })
      .where(eq(advisorRequestsTable.id, requestId))
      .returning()

    return res
  } catch (e: any) {
    throw new Error(e.message)
  }
}

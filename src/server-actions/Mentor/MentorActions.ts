"use server"

import { CreateServerAction } from ".."
import { AuthUserAction } from "../User/AuthUserAction"
import { GetUserPermissionsParsedAction } from "../UserRoles/UserRole"
import { PermissionChecker } from "@/src/lib/PermissionCheker"
import {
  ArchiveGroupSessionSpace,
  ArchiveSessionSpace,
  ConfirmGroupSessionAttendance,
  ConfirmSessionAttendance,
  GetSessionRequestsBySlot,
  CreateSessionRequest,
  DeletePendingSessionRequestsForSlot,
  GetAcceptedSessionRequestsForMentee,
  GetAcceptedSessionRequestsForMentor,
  GetAcceptedSessionRequestsForMentorOnDate,
  GetAvailabilitySlotsList,
  GetEngagementsForUser,
  GetFeedbackForSession,
  GetFeedbackSubmittersForSessions,
  GetMentorAvailabilitySlots,
  GetMentors,
  GetMentorsList,
  GetPendingSessionRequestsForMentor,
  DeleteSessionRequestsByIds,
  GetSessionById,
  GetSessionRequestById,
  GetSessionRequestsByIds,
  GetSessionRequestsForMenteeAndMentor,
  GetSessionRequestsForMentorByStatus,
  GetSessionsList,
  GetEngagedMenteesList,
  GetSharedSpacesForSessions,
  HasAcceptedOverlap,
  HasPendingSessionRequest,
  RecalculateMentorActiveStatus,
  ReplaceMentorAvailabilitySlots,
  ResubmitSessionRequest,
  SubmitMentorshipFeedback,
  SuggestSlots,
  UpdateSessionRequestStatus,
  type GetMentorFilters,
  type MentorAvailabilitySlotPayload
} from "@/src/db/data-access/mentor/query"
import {
  splitUtcToLocal,
  toUtcStorage,
  toViewerZoneRequest
} from "@/src/utils/timezone"
import { SearchUserProfile } from "@/src/db/data-access/profile/query"
import type {
  AvailabilitySlotItem,
  EngagedMenteeItem,
  MentorAvailabilityGroup,
  MentorListFilters,
  MentorListItem,
  RawSessionListRow,
  SessionDetail,
  SessionListFilters,
  SessionListItem
} from "@/src/types/Mentorship/Mentorship"
import type { PaginationType } from "@/src/components/common/types/pagination.type"
import type {
  Engagement,
  EngagementStatus,
  FeedbackItem
} from "@/src/components/Dashboard/profile/engagements/types"
import type { SpaceBasic } from "@/src/db/data-access/mentor/query"
import {
  notifySessionSlotSuggested,
  notifySessionSlotTimeChanged
} from "@/src/services/notify/mentor/session"
import { NotificationEvent } from "@/src/services/notify/types/events"
import {
  SendMentorSlotSuggestionNotification,
  SendSlotTimeChangedNotification
} from "@/src/services/notifications/Mentor/utils"
import { updateUserProfile } from "@/src/db/data-access/profile/query"
import { GetUserRewardBalance } from "@/src/db/data-access/reward/query"
import { AddRecommendationAction } from "@/src/server-actions/Recommendation/recommendation"
import {
  ENGAGED_MENTEES_PAGE_LIMIT,
  DEFAULT_TIMEZONE,
  EXPORT_ALL_LIMIT,
  MENTORSHIP_RP_THRESHOLD_ENABLED,
  REPUTATION_POINTS_REWARD_ID,
  RP_THRESHOLD,
  SESSION_REQUEST_DESCRIPTION_MAX_LENGTH,
  SESSION_REQUEST_TOPIC_MAX_LENGTH
} from "@/src/utils/constants"
import { isSuperAdmin } from "@/src/utils/helpers"
import { getFeatureFlag } from "@/src/db/data-access/feature-flags/query"
import {
  expandOccurrences,
  MIN_DURATION_MINS,
  nextOccurrenceDate,
  toEndMins,
  toMins
} from "@/src/utils/time"
import { SendSystemNotification } from "@/src/services/system-notification/SystemNotification.utils"
import { sendPushNotification } from "@/src/services/notifications/PushNotification.utils"
import { createAbsoluteUrl } from "@/src/utils/clientHelper"
import { getSpaceBasePath } from "@/src/utils/helpers"
import {
  createSessionRequestEmailNotification,
  createSessionResponseEmailNotification
} from "@/src/services/notify/sessionRequest/sessionRequest"
import moment from "moment-timezone"
import { SelectRecommendation } from "@/src/db/schema"

// ── Types ──────────────────────────────────────────────────────────────────────

interface SaveMentorSetupPayload {
  userId: string
  professional_title: string
  company: string
  engagement_type: string
}

export interface SlotOccurrence {
  key: string
  slotId: number
  displayDate: string
  start_time: string
  end_time: string
  session_type: string
  repeat_type: string
}

// ── Actions ────────────────────────────────────────────────────────────────────

/** Super Admin only — used by the mentors/sessions CSV export actions. */
const getSuperAdmin = async () => {
  const user = await AuthUserAction()
  if (!user || !(await isSuperAdmin(user))) {
    throw new Error("Forbidden", { cause: 403 })
  }
  return user
}

/** Save mentor professional_title and company. */
export const SaveMentorSetupAction = CreateServerAction(
  true,
  async (payload: SaveMentorSetupPayload) => {
    try {
      await updateUserProfile(payload.userId, {
        professional_title: payload.professional_title,
        company: payload.company,
        engagement_type: payload.engagement_type || "both"
      })
      await RecalculateMentorActiveStatus(payload.userId)
      return { success: true }
    } catch (error) {
      console.error("SaveMentorSetupAction error:", error)
      return { error: "Failed to save mentor setup" }
    }
  }
)

export const GetMentorSuggestableSlotsAction = CreateServerAction(
  true,
  async (payload: { mentorId: string; afterDate: string }) => {
    try {
      const [rawSlots, acceptedBookings] = await Promise.all([
        GetMentorAvailabilitySlots(payload.mentorId),
        GetAcceptedSessionRequestsForMentor(payload.mentorId)
      ])

      // mentor_availability_slots — start_time/end_time are UTC; converted
      // here to the zone this row was itself saved under, then handled by
      // the exact same date-expansion logic as before (unchanged below).
      const slots = rawSlots.map((s) => {
        const tz = s.timezone || DEFAULT_TIMEZONE
        return {
          id: s.id,
          date: s.repeat_start_date,
          start_time: splitUtcToLocal(s.start_time, tz).time,
          end_time: splitUtcToLocal(s.end_time, tz).time,
          session_type: s.session_type,
          repeat_type: s.repeat_type,
          repeat_end_date: s.repeat_end_date
        }
      })

      const after = moment(payload.afterDate, "YYYY-MM-DD")
      const occurrences: SlotOccurrence[] = []

      const isBooked = (dateStr: string, slotStart: string, slotEnd: string) =>
        acceptedBookings.some(
          (r) =>
            r.session_date === dateStr &&
            toMins(r.start_time) < toEndMins(slotEnd, slotStart) &&
            toMins(slotStart) < toEndMins(r.end_time, r.start_time)
        )

      for (const slot of slots) {
        const slotStart = moment(slot.date, "YYYY-MM-DD")
        const endDate = slot.repeat_end_date
          ? moment(slot.repeat_end_date, "YYYY-MM-DD")
          : moment(payload.afterDate, "YYYY-MM-DD").add(60, "days")

        if (slot.repeat_type === "none") {
          if (
            slotStart.isAfter(after) &&
            !isBooked(slot.date, slot.start_time, slot.end_time)
          ) {
            occurrences.push({
              key: `${slot.id}-${slot.date}`,
              slotId: slot.id,
              displayDate: slot.date,
              start_time: slot.start_time,
              end_time: slot.end_time,
              session_type: slot.session_type,
              repeat_type: slot.repeat_type
            })
          }
          continue
        }

        const cursor = after.clone().add(1, "day")

        while (!cursor.isAfter(endDate)) {
          const applies =
            slot.repeat_type === "daily" ||
            (slot.repeat_type === "weekly" && cursor.day() === slotStart.day())

          if (applies && !cursor.isBefore(slotStart)) {
            const dateStr = cursor.format("YYYY-MM-DD")
            if (!isBooked(dateStr, slot.start_time, slot.end_time)) {
              occurrences.push({
                key: `${slot.id}-${dateStr}`,
                slotId: slot.id,
                displayDate: dateStr,
                start_time: slot.start_time,
                end_time: slot.end_time,
                session_type: slot.session_type,
                repeat_type: slot.repeat_type
              })
            }
          }
          cursor.add(1, "day")
        }
      }

      return { success: true, data: occurrences }
    } catch (error) {
      console.error("GetMentorSuggestableSlotsAction error:", error)
      return { error: "Failed to fetch available slots" }
    }
  }
)

// ── mentor_availability_slots — UTC-correct replacement, see schema.ts ─────────

/** Fetch all availability slots for a mentor from the new, UTC-correct table.
 * Rows are raw UTC — callers convert to the viewer's own zone for display. */
export const GetMentorAvailabilitySlotsAction = CreateServerAction(
  true,
  async (mentorId: string) => {
    try {
      const slots = await GetMentorAvailabilitySlots(mentorId)
      return { success: true, data: slots }
    } catch (error) {
      console.error("GetMentorAvailabilitySlotsAction error:", error)
      return { error: "Failed to fetch availability" }
    }
  }
)

interface LocalAvailabilitySlotInput {
  date: string
  start_time: string
  end_time: string
  session_type: string
  repeat_type: string
  repeat_end_date?: string | null
  /** The zone this slot's start_time/end_time are already expressed in —
   * present for an existing slot being resent unedited (see serializeSlots
   * in MentorCalendar.tsx). When set, THIS zone converts the slot, not the
   * mentor's current profile.timezone: an unedited slot's wall-clock time
   * must keep meaning what it meant when it was saved, even if the mentor's
   * own zone has since changed. Absent for a genuinely new/edited slot,
   * which is meant to be interpreted in the mentor's current zone. */
  timezone?: string
}

/** Replace all slots for a mentor, converting each from its own local
 * wall-clock input to UTC — using the slot's own snapshotted timezone when
 * resending an unedited slot, or the mentor's current profile.timezone
 * (looked up here, not sent by the client) for a genuinely new/edited one. */
export const UpdateAvailabilitySlotsAction = CreateServerAction(
  true,
  async (payload: {
    mentorId: string
    slots: LocalAvailabilitySlotInput[]
  }) => {
    try {
      const { mentorId, slots } = payload

      const authUser = await AuthUserAction()
      if (!authUser || authUser.unique_id !== mentorId) {
        return { error: "Unauthorised" }
      }

      const profile = await SearchUserProfile(mentorId)
      const currentTimezone = profile?.timezone || DEFAULT_TIMEZONE

      const utcSlots: MentorAvailabilitySlotPayload[] = slots.map((slot) => {
        const timezone = slot.timezone || currentTimezone
        const start = toUtcStorage(slot.date, slot.start_time, timezone)
        const end = toUtcStorage(slot.date, slot.end_time, timezone)
        return {
          start_time: start,
          end_time: end,
          session_type: slot.session_type,
          repeat_type: slot.repeat_type,
          // Calendar-date boundaries — carried through as-is, not derived
          // from the UTC-converted datetime, since slicing a UTC string can
          // land on the day before/after the local date the mentor picked.
          repeat_start_date: slot.date,
          repeat_end_date: slot.repeat_end_date ?? null,
          timezone
        }
      })

      await ReplaceMentorAvailabilitySlots(mentorId, utcSlots)
      await RecalculateMentorActiveStatus(mentorId)

      return { success: true }
    } catch (error) {
      console.error("UpdateAvailabilitySlotsAction error:", error)
      return { error: "Failed to update availability" }
    }
  }
)

/** A slot's date/time changed while it had pending requests on it — rather
 * than silently moving a request to a time the mentee never agreed to (they
 * might not be free then), or leaving a stale request pointing at a time
 * that no longer exists, those requests are removed and the mentee is told
 * to resubmit if they're still interested. Called by the client after a
 * slot edit succeeds, only once the mentor confirmed they want to proceed
 * despite pending requests. */
export const NotifySlotTimeChangedAction = CreateServerAction(
  true,
  async (payload: { requestIds: number[] }) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { error: "Unauthorised" }
      if (!payload.requestIds.length) return { success: true }

      const requests = await GetSessionRequestsByIds(payload.requestIds)
      const ownRequests = requests.filter(
        (request) => request.mentor_id === authUser.unique_id
      )
      if (!ownRequests.length) return { success: true }

      await DeleteSessionRequestsByIds(ownRequests.map((r) => r.id))

      await Promise.all(
        ownRequests.map(async (request) => {
          await notifySessionSlotTimeChanged(
            NotificationEvent.SESSION_SLOT_TIME_CHANGED,
            request
          )
          await SendSlotTimeChangedNotification(request)
        })
      )

      return { success: true }
    } catch (error) {
      console.error("NotifySlotTimeChangedAction error:", error)
      return { error: "Failed to notify affected students" }
    }
  }
)

export const GetActiveMentorsAction = CreateServerAction(
  false,
  async (filters: GetMentorFilters = {}) => {
    try {
      const result = await GetMentors(filters)
      return {
        success: true,
        data: result.mentors,
        pagination: result.pagination
      }
    } catch (error) {
      console.error("GetActiveMentorsAction error:", error)
      return { success: false, error: "Failed to fetch active mentors" }
    }
  }
)

// ── Session Requests ────────────────────────────────────────────────────────────

interface CreateSessionRequestPayload {
  mentorId: string
  availabilitySlotId: number
  sessionDate: string
  startTime: string
  endTime: string
  topic: string
  description?: string
  recurring?: boolean
  repeatEndDate?: string | null
}

/** Mentee submits a request for a specific occurrence of a mentor's availability slot. */
export const CreateSessionRequestAction = CreateServerAction(
  true,
  async (payload: CreateSessionRequestPayload) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { error: "Unauthorised" }

      // Super admins can view mentor availability but never submit a request
      // themselves — the platform's usual "admins bypass everything" rule is
      // intentionally NOT applied here, so isSuperAdmin is forced to false.
      const permsResponse = await GetUserPermissionsParsedAction(
        authUser.unique_id
      )
      if (!permsResponse.success) return { error: permsResponse.error }
      const permissionChecker = new PermissionChecker(
        "global",
        permsResponse.data,
        false
      )
      if (!permissionChecker.canAccess("mentorship.session.request")) {
        return { error: "You do not have permission to request a session" }
      }

      if (!payload.topic?.trim()) {
        return { error: "Topic is required" }
      }
      if (payload.topic.trim().length > SESSION_REQUEST_TOPIC_MAX_LENGTH) {
        return {
          error: `Topic must be ${SESSION_REQUEST_TOPIC_MAX_LENGTH} characters or fewer`
        }
      }
      if (
        (payload.description?.length ?? 0) >
        SESSION_REQUEST_DESCRIPTION_MAX_LENGTH
      ) {
        return {
          error: `Description must be ${SESSION_REQUEST_DESCRIPTION_MAX_LENGTH} characters or fewer`
        }
      }

      // payload.sessionDate/startTime/endTime arrive in the REQUESTING
      // MENTEE'S own zone (MentorCalendar.tsx builds them from viewer-zone-
      // converted slot display). Normalized here to the MENTOR's own zone
      // before any validation or storage — every session_requests row for a
      // given mentor must share one consistent zone, since different
      // mentees (potentially in different zones) get compared against each
      // other (group-session grouping) and the mentor needs to see their
      // own sessions in their own zone.
      const menteeTimezone = authUser.profile?.timezone || DEFAULT_TIMEZONE
      const mentorProfile = await SearchUserProfile(payload.mentorId)
      const mentorTimezone = mentorProfile?.timezone || DEFAULT_TIMEZONE

      const startUtc = toUtcStorage(
        payload.sessionDate,
        payload.startTime,
        menteeTimezone
      )
      const endUtc = toUtcStorage(
        payload.sessionDate,
        payload.endTime,
        menteeTimezone
      )
      const mentorStart = splitUtcToLocal(startUtc, mentorTimezone)
      const mentorEnd = splitUtcToLocal(endUtc, mentorTimezone)
      const sessionDate = mentorStart.date
      const startTime = mentorStart.time
      const endTime = mentorEnd.time

      if (moment.utc(startUtc).isBefore(moment.utc())) {
        return { error: "Cannot request a session in the past" }
      }

      const rpFlag = await getFeatureFlag([MENTORSHIP_RP_THRESHOLD_ENABLED])
      if (rpFlag?.is_enabled) {
        const threshold = rpFlag.value ?? RP_THRESHOLD
        const thresholdValue = parseInt(threshold, 10)
        const balance = await GetUserRewardBalance(
          authUser.unique_id,
          REPUTATION_POINTS_REWARD_ID
        )
        const currentBalance = balance?.current_balance ?? 0
        if (currentBalance < thresholdValue) {
          return {
            error: `Not enough RP to request a session. You need at least ${threshold} RP.`
          }
        }
      }

      // mentor_availability_slots — same table MentorCalendar.tsx sources its
      // slot ids from. start_time/end_time come back as UTC; converted here
      // to the mentor's own zone, same frame as sessionDate/startTime/endTime
      // above, so the comparison below is apples-to-apples.
      const rawSlots = await GetMentorAvailabilitySlots(payload.mentorId)
      const rawSlot = rawSlots.find((s) => s.id === payload.availabilitySlotId)
      if (!rawSlot) {
        return { error: "This slot is no longer available" }
      }
      const slot = {
        ...rawSlot,
        start_time: splitUtcToLocal(rawSlot.start_time, mentorTimezone).time,
        end_time: splitUtcToLocal(rawSlot.end_time, mentorTimezone).time
      }

      const requestedStart = toMins(startTime)
      const requestedEnd = toEndMins(endTime, startTime)
      if (
        requestedEnd - requestedStart < MIN_DURATION_MINS ||
        requestedStart < toMins(slot.start_time) ||
        requestedEnd > toEndMins(slot.end_time, slot.start_time)
      ) {
        return { error: "Selected time is outside the mentor's availability" }
      }

      if (payload.recurring && slot.repeat_type === "none") {
        return { error: "This slot doesn't repeat" }
      }
      const repeatType = payload.recurring ? slot.repeat_type : "none"
      let repeatEndDate: string | null = null
      if (payload.recurring) {
        repeatEndDate = payload.repeatEndDate?.trim() || slot.repeat_end_date
        if (
          repeatEndDate &&
          moment(repeatEndDate, "YYYY-MM-DD").isBefore(
            moment(sessionDate, "YYYY-MM-DD")
          )
        ) {
          return {
            error: "Repeat-until date can't be before the session date"
          }
        }
        if (
          slot.repeat_end_date &&
          repeatEndDate &&
          repeatEndDate > slot.repeat_end_date
        ) {
          return {
            error:
              "Repeat-until date can't be after the mentor's availability ends"
          }
        }
        if (
          repeatType === "weekly" &&
          repeatEndDate &&
          moment(repeatEndDate, "YYYY-MM-DD").day() !==
            moment(sessionDate, "YYYY-MM-DD").day()
        ) {
          return {
            error: "Repeat-until date must fall on the same weekday as the slot"
          }
        }
      }

      const alreadyRequested = await HasPendingSessionRequest(
        authUser.unique_id,
        payload.mentorId,
        mentorTimezone,
        sessionDate,
        requestedStart,
        requestedEnd,
        repeatType,
        repeatEndDate
      )
      if (alreadyRequested) {
        return { error: "You already have a pending request for this slot" }
      }

      const alreadyBooked = await HasAcceptedOverlap(
        payload.mentorId,
        mentorTimezone,
        sessionDate,
        requestedStart,
        requestedEnd,
        repeatType,
        repeatEndDate,
        slot.session_type,
        authUser.unique_id
      )
      if (alreadyBooked) {
        return { error: "This time has already been booked" }
      }

      const request = await CreateSessionRequest({
        mentorId: payload.mentorId,
        menteeId: authUser.unique_id,
        availabilitySlotId: payload.availabilitySlotId,
        sessionDate,
        startTime,
        endTime,
        startAt: startUtc,
        endAt: endUtc,
        sessionType: slot.session_type,
        topic: payload.topic.trim(),
        description: payload.description?.trim() || null,
        repeatType,
        repeatEndDate
      })

      const menteeName = `${authUser.first_name} ${authUser.last_name}`.trim()
      const requestsInboxUrl = createAbsoluteUrl("/profile/session-requests")
      const newRequestTemplate = {
        title: "New session request",
        body: `${menteeName} wants to discuss "${request.topic}"`,
        deep_link: requestsInboxUrl,
        icon: authUser.profile_url || ""
      }

      await SendSystemNotification({
        user_id: authUser.unique_id,
        receivers: [payload.mentorId],
        template: newRequestTemplate
      })

      await sendPushNotification({
        receivers: [payload.mentorId],
        template: newRequestTemplate
      })

      await createSessionRequestEmailNotification(
        payload.mentorId,
        request,
        menteeName
      )

      return { success: true, data: request }
    } catch (error) {
      console.error("CreateSessionRequestAction error:", error)
      return { error: "Failed to submit session request" }
    }
  }
)

/** Fetch the current mentee's own session requests toward a given mentor. */
export const GetMySessionRequestsForMentorAction = CreateServerAction(
  true,
  async (mentorId: string) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { error: "Unauthorised" }

      const requests = await GetSessionRequestsForMenteeAndMentor(
        authUser.unique_id,
        mentorId
      )
      return { success: true, data: requests }
    } catch (error) {
      console.error("GetMySessionRequestsForMentorAction error:", error)
      return { error: "Failed to fetch session requests" }
    }
  }
)

/** Fetch a mentor's session requests for one status tab (Pending/Accepted/Rejected) of their Requests inbox. */
export const GetSessionRequestsForMentorByStatusAction = CreateServerAction(
  true,
  async (
    mentorId: string,
    status: "pending" | "accepted" | "rejected",
    page = 1,
    limit = 10
  ) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser || authUser.unique_id !== mentorId) {
        return { error: "Unauthorised" }
      }

      const result = await GetSessionRequestsForMentorByStatus(
        mentorId,
        status,
        page,
        limit
      )
      return {
        success: true,
        data: result.requests,
        pagination: result.pagination
      }
    } catch (error) {
      console.error("GetSessionRequestsForMentorByStatusAction error:", error)
      return { error: "Failed to fetch session requests" }
    }
  }
)

/** Fetch a mentor's accepted bookings — used to grey out already-booked times on the calendar. */
export const GetAcceptedSessionRequestsForMentorAction = CreateServerAction(
  true,
  async (mentorId: string) => {
    try {
      const requests = await GetAcceptedSessionRequestsForMentor(mentorId)
      return { success: true, data: requests }
    } catch (error) {
      console.error("GetAcceptedSessionRequestsForMentorAction error:", error)
      return { error: "Failed to fetch booked sessions" }
    }
  }
)

/** A mentor's accepted bookings for a single date (YYYY-MM-DD) — used by the
 * "Booked Slots" day navigator so each day-click only fetches that day's
 * sessions instead of the mentor's whole booking history. Private — includes
 * mentee PII, so only the mentor themselves can fetch this. */
export const GetAcceptedSessionRequestsForMentorOnDateAction =
  CreateServerAction(true, async (mentorId: string, date: string) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser || authUser.unique_id !== mentorId) {
        return { error: "Unauthorised" }
      }
      const requests = await GetAcceptedSessionRequestsForMentorOnDate(
        mentorId,
        date
      )
      return { success: true, data: requests }
    } catch (error) {
      console.error(
        "GetAcceptedSessionRequestsForMentorOnDateAction error:",
        error
      )
      return { error: "Failed to fetch booked sessions" }
    }
  })

/** A mentee's own accepted bookings — private, only the mentee themselves can fetch this. */
export const GetAcceptedSessionRequestsForMenteeAction = CreateServerAction(
  true,
  async (menteeId: string) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser || authUser.unique_id !== menteeId) {
        return { error: "Unauthorised" }
      }
      const requests = await GetAcceptedSessionRequestsForMentee(menteeId)
      return { success: true, data: requests }
    } catch (error) {
      console.error("GetAcceptedSessionRequestsForMenteeAction error:", error)
      return { error: "Failed to fetch booked sessions" }
    }
  }
)

/** Fetch a mentor's pending requests — used for badge counts on the mentor's own calendar. */
export const GetPendingSessionRequestsForMentorAction = CreateServerAction(
  true,
  async (mentorId: string) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser || authUser.unique_id !== mentorId) {
        return { error: "Unauthorised" }
      }
      const requests = await GetPendingSessionRequestsForMentor(mentorId)
      return { success: true, data: requests }
    } catch (error) {
      console.error("GetPendingSessionRequestsForMentorAction error:", error)
      return { error: "Failed to fetch pending requests" }
    }
  }
)

/** Mentor accepts or rejects a pending session request. Pass `spaceId` when
 * accepting with a workspace attached, so the session can link straight to it. */
export const RespondToSessionRequestAction = CreateServerAction(
  true,
  async (
    requestId: number,
    status: "accepted" | "rejected",
    spaceId?: string | null,
    rejectReason?: string
  ) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { error: "Unauthorised" }

      const request = await GetSessionRequestById(requestId)
      if (!request || request.mentor_id !== authUser.unique_id) {
        return { error: "Unauthorised" }
      }
      if (request.status !== "pending" && request.status !== "resubmitted") {
        return { error: "This request has already been responded to" }
      }

      const updated = await UpdateSessionRequestStatus(
        requestId,
        status,
        spaceId,
        rejectReason
      )

      const mentorName = `${authUser.first_name} ${authUser.last_name}`.trim()
      const responseTemplate = {
        title:
          status === "accepted"
            ? "Session request accepted"
            : "Session request declined",
        body:
          status === "accepted"
            ? `${mentorName} accepted your session request: "${request.topic}"`
            : rejectReason
              ? `${mentorName} declined your session request: "${request.topic}" — ${rejectReason}`
              : `${mentorName} declined your session request: "${request.topic}"`,
        deep_link: createAbsoluteUrl(
          `/profile/${request.mentor_id}/availability`
        ),
        icon: authUser.profile_url || ""
      }

      await SendSystemNotification({
        user_id: authUser.unique_id,
        receivers: [request.mentee_id],
        template: responseTemplate
      })

      await sendPushNotification({
        receivers: [request.mentee_id],
        template: responseTemplate
      })

      await createSessionResponseEmailNotification(
        updated ?? request,
        mentorName,
        status
      )

      return { success: true, data: updated }
    } catch (error) {
      console.error("RespondToSessionRequestAction error:", error)
      return { error: "Failed to respond to session request" }
    }
  }
)

/**
 * Mentor removes a slot they offered — clears any pending requests that were
 * made against it. Pass sessionDate for a single-occurrence delete, or omit
 * it when the whole recurring series is removed. Accepted requests are left
 * alone; only "pending" ones are cleared.
 */
export const DeleteSessionRequestsForRemovedSlotAction = CreateServerAction(
  true,
  async (payload: {
    mentorId: string
    startTime: string
    endTime: string
    sessionDate?: string
  }) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser || authUser.unique_id !== payload.mentorId) {
        return { error: "Unauthorised" }
      }

      const deleted = await DeletePendingSessionRequestsForSlot(
        payload.mentorId,
        payload.startTime,
        payload.endTime,
        payload.sessionDate
      )
      return { success: true, data: deleted }
    } catch (error) {
      console.error("DeleteSessionRequestsForRemovedSlotAction error:", error)
      return { error: "Failed to clean up session requests" }
    }
  }
)

// ── Engagements ─────────────────────────────────────────────────────────────────

function deriveEngagementStatus(
  viewerId: string,
  confirmations: Record<string, string>,
  submitters: string[]
): EngagementStatus {
  const viewerConfirmed = !!confirmations[viewerId]
  const viewerSubmitted = submitters.includes(viewerId)

  return viewerConfirmed && viewerSubmitted ? "completed" : "upcoming"
}

type SessionRequestRow = Awaited<
  ReturnType<typeof GetEngagementsForUser>
>[number]

function buildEngagement(
  req: SessionRequestRow,
  viewerId: string,
  viewerTimezone: string,
  feedbackSubmitters: string[],
  fallbackSpace: SpaceBasic | null
): Engagement {
  const isMentor = req.mentor_id === viewerId
  const counterpartUser = isMentor ? req.mentee : req.mentor

  // Converts to the viewer's OWN zone via start_at/end_at when present, so an
  // accepted booking reads as the same real moment for both sides — the same
  // shared conversion used for comparing/displaying requests everywhere else
  // (see toViewerZoneRequest). Falls back to the legacy mentor-zone-
  // normalized fields for pre-migration rows still missing start_at/end_at.
  const {
    session_date: sessionDate,
    start_time: startTime,
    end_time: endTime
  } = toViewerZoneRequest(req, viewerTimezone)

  const firstName = counterpartUser?.first_name ?? ""
  const lastName = counterpartUser?.last_name ?? ""
  const roleParts = [
    counterpartUser?.profile?.professional_title,
    counterpartUser?.profile?.company
  ].filter(Boolean)

  const confirmations = (req.attendee_confirmations ?? {}) as Record<
    string,
    string
  >
  const space = req.space ?? fallbackSpace

  // For group sessions, use the shared space name as the display title so
  // every participant sees the same label (not the individual mentee's topic).
  const displayTopic =
    req.session_type === "group" ? (space?.space_name ?? req.topic) : req.topic

  return {
    id: req.id,
    topic: displayTopic,
    description: req.description ?? "",
    sessionDate,
    startTime,
    endTime,
    sessionType: req.session_type as "1:1" | "group",
    status: deriveEngagementStatus(viewerId, confirmations, feedbackSubmitters),
    counterpart: {
      id: counterpartUser?.unique_id ?? "",
      name: `${firstName} ${lastName}`.trim() || "Unknown",
      email: counterpartUser?.email ?? undefined,
      role: roleParts.join(" · ") || (isMentor ? "Mentee" : "Mentor"),
      initials: `${firstName[0] ?? "?"}${lastName[0] ?? "?"}`.toUpperCase(),
      avatarUrl: counterpartUser?.profile_url ?? undefined
    },
    spaceId: req.space_id ?? fallbackSpace?.id ?? undefined,
    spaceName: space?.space_name ?? undefined,
    spaceSlug: space?.space_slug ?? undefined,
    spaceCreatedBy: space?.created_by ?? undefined,
    isSpaceArchived: req.is_space_archived ?? false,
    isMentor,
    isViewerConfirmed: !!confirmations[viewerId],
    feedbackSubmittedByViewer: feedbackSubmitters.includes(viewerId)
  }
}

/** Fetch all engagements (accepted + completed sessions) for the authenticated user. */
export const GetEngagementsAction = CreateServerAction(true, async () => {
  try {
    const authUser = await AuthUserAction()
    if (!authUser) return { error: "Unauthorised" }
    const viewerTimezone = authUser.profile?.timezone || DEFAULT_TIMEZONE

    const requests = await GetEngagementsForUser(authUser.unique_id)
    const feedbackMap = await GetFeedbackSubmittersForSessions(
      requests.map((r) => r.id)
    )

    // For sessions accepted before space_id was saved, fall back to finding
    // a shared independent space between mentor and mentee
    const sessionsWithoutSpace = requests.filter((r) => !r.space_id)
    const fallbackSpaces = await GetSharedSpacesForSessions(
      sessionsWithoutSpace.map((r) => ({
        sessionId: r.id,
        mentorId: r.mentor_id,
        menteeId: r.mentee_id
      }))
    )

    // For mentors: collapse group-session rows that share the same availability_slot_id
    // + session_date + start_time into a single engagement (one per occurrence).
    const grouped = new Map<string, SessionRequestRow[]>() // "slotId|date|startTime" → rows
    const individual: SessionRequestRow[] = []

    for (const req of requests) {
      const isMentorRow = req.mentor_id === authUser.unique_id
      if (
        req.session_type === "group" &&
        isMentorRow &&
        req.availability_slot_id
      ) {
        const key = `${req.availability_slot_id}|${req.session_date}|${req.start_time}`
        if (!grouped.has(key)) grouped.set(key, [])
        grouped.get(key)!.push(req)
      } else {
        individual.push(req)
      }
    }

    const engagements: Engagement[] = []

    // Build one engagement per group slot
    for (const rows of grouped.values()) {
      const rep = rows[0] // representative row
      const allIds = rows.map((r) => r.id)
      // Mentor has confirmed if they appear in the representative row's confirmations
      // Mentor is considered to have submitted feedback if they submitted for
      const repSubmitters = allIds.flatMap((id) => feedbackMap[id] ?? [])
      const eng = buildEngagement(
        rep,
        authUser.unique_id,
        viewerTimezone,
        repSubmitters,
        fallbackSpaces[rep.id] ?? null
      )
      engagements.push({
        ...eng,
        attendeeCount: rows.length,
        groupSessionRequestIds: allIds,
        attendees: rows.map((r) => {
          const first = r.mentee?.first_name ?? ""
          const last = r.mentee?.last_name ?? ""
          return {
            id: r.mentee?.unique_id ?? r.mentee_id,
            name: `${first} ${last}`.trim() || "Unknown",
            email: r.mentee?.email ?? undefined,
            initials: `${first[0] ?? "?"}${last[0] ?? "?"}`.toUpperCase(),
            avatarUrl: r.mentee?.profile_url ?? undefined
          }
        })
      })
    }

    // Build individual (1:1 + mentee-side group) engagements
    for (const req of individual) {
      engagements.push(
        buildEngagement(
          req,
          authUser.unique_id,
          viewerTimezone,
          feedbackMap[req.id] ?? [],
          fallbackSpaces[req.id] ?? null
        )
      )
    }

    // Re-sort: overdue first, then upcoming, then completed (mirrors original desc date sort)
    const statusOrder: Record<EngagementStatus, number> = {
      overdue: 0,
      open: 1,
      upcoming: 2,
      completed: 3
    }
    engagements.sort(
      (a, b) =>
        statusOrder[a.status] - statusOrder[b.status] ||
        b.sessionDate.localeCompare(a.sessionDate)
    )

    return { success: true, data: engagements }
  } catch (error) {
    console.error("GetEngagementsAction error:", error)
    return { error: "Failed to fetch engagements" }
  }
})

/** Confirm that the authenticated user attended the session.
 *  For a mentor confirming a group session, attendance is stamped on every
 *  session_request row that belongs to the same availability slot. */
export const ConfirmSessionCompletionAction = CreateServerAction(
  true,
  async (sessionId: number) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { error: "Unauthorised" }

      const session = await GetSessionRequestById(sessionId)
      if (!session) return { error: "Session not found" }
      if (
        session.mentor_id !== authUser.unique_id &&
        session.mentee_id !== authUser.unique_id
      ) {
        return { error: "Unauthorised" }
      }

      const isMentor = session.mentor_id === authUser.unique_id
      const isGroup = session.session_type === "group"

      if (isMentor && isGroup && session.availability_slot_id) {
        // Stamp the mentor's confirmation on every mentee's row in this group slot
        const siblings = await GetSessionRequestsBySlot(
          session.availability_slot_id,
          session.mentor_id,
          session.session_date,
          session.start_time
        )
        await ConfirmGroupSessionAttendance(
          siblings.map((s) => s.id),
          authUser.unique_id
        )
      } else {
        await ConfirmSessionAttendance(sessionId, authUser.unique_id)
      }

      return { success: true }
    } catch (error) {
      console.error("ConfirmSessionCompletionAction error:", error)
      return { error: "Failed to confirm session" }
    }
  }
)

/** Mentor archives the space for a session (or the whole group slot).
 *  For group sessions, is_space_archived is set on every row in the slot. */
export const ArchiveSpaceAction = CreateServerAction(
  true,
  async (sessionId: number) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { error: "Unauthorised" }

      const session = await GetSessionRequestById(sessionId)
      if (!session) return { error: "Session not found" }
      if (session.mentor_id !== authUser.unique_id)
        return { error: "Unauthorised" }

      const isGroup = session.session_type === "group"

      if (isGroup && session.availability_slot_id) {
        const siblings = await GetSessionRequestsBySlot(
          session.availability_slot_id,
          session.mentor_id,
          session.session_date,
          session.start_time
        )
        await ArchiveGroupSessionSpace(siblings.map((s) => s.id))
      } else {
        const updated = await ArchiveSessionSpace(sessionId)
        if (!updated) return { error: "Session not found" }
      }

      return { success: true }
    } catch (error) {
      console.error("ArchiveSpaceAction error:", error)
      return { error: "Failed to archive space" }
    }
  }
)

/** Submit star-rating feedback for a completed session. */
export const SubmitMentorshipFeedbackAction = CreateServerAction(
  true,
  async (
    sessionId: number,
    rating: number,
    comment?: string,
    visibility: "public" | "private" = "public"
  ) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { error: "Unauthorised" }

      if (rating < 1 || rating > 5)
        return { error: "Rating must be between 1 and 5" }

      const session = await GetSessionRequestById(sessionId)
      if (!session) return { error: "Session not found" }

      const isMentor = session.mentor_id === authUser.unique_id
      const isMentee = session.mentee_id === authUser.unique_id
      if (!isMentor && !isMentee) return { error: "Unauthorised" }

      // Derive recipient:
      // - Mentor in 1:1 → feedback for the mentee
      // - Mentee → feedback for the mentor
      // - Mentor in group → group-wide feedback (null recipient)
      const isGroup = session.session_type === "group"
      const recipientId = isMentor
        ? isGroup
          ? null
          : session.mentee_id
        : session.mentor_id

      const row = await SubmitMentorshipFeedback(
        sessionId,
        authUser.unique_id,
        recipientId,
        rating,
        comment,
        visibility
      )
      if (!row) return { error: "Feedback already submitted" }

      // Public feedback also becomes a recommendation on the recipient's
      // profile — one entry per mentee when a mentor rates a group session,
      // otherwise a single entry for whichever side (mentor or mentee) is rated.
      if (visibility === "public") {
        const receiverIds =
          isMentor && isGroup && session.availability_slot_id
            ? (
                await GetSessionRequestsBySlot(
                  session.availability_slot_id,
                  session.mentor_id,
                  session.session_date,
                  session.start_time
                )
              ).map((s) => s.mentee_id)
            : [recipientId]

        await Promise.all(
          receiverIds
            .filter((receiverId): receiverId is string => !!receiverId)
            .map((receiverId) =>
              AddRecommendationAction({
                recommender_id: authUser.unique_id,
                receiver_id: receiverId,
                rating,
                content: comment?.trim() || "",
                type: "mentorship"
              } as SelectRecommendation)
            )
        )
      }

      return { success: true }
    } catch (error) {
      console.error("SubmitMentorshipFeedbackAction error:", error)
      return { error: "Failed to submit feedback" }
    }
  }
)

/** Fetch all feedback visible to the authenticated viewer for a completed session.
 *  For a mentor's grouped group session, queries feedback across all sibling rows. */
export const GetEngagementFeedbackAction = CreateServerAction(
  true,
  async (sessionId: number) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { error: "Unauthorised" }

      const session = await GetSessionRequestById(sessionId)
      if (!session) return { error: "Session not found" }
      if (
        session.mentor_id !== authUser.unique_id &&
        session.mentee_id !== authUser.unique_id
      ) {
        return { error: "Unauthorised" }
      }

      const isMentor = session.mentor_id === authUser.unique_id
      const isGroup = session.session_type === "group"

      // For group sessions (both mentor AND mentee), collect feedback from all
      // sibling rows so the mentor's group-wide feedback (saved on one row) is
      // visible to every mentee in the group.
      let allSessionIds = [sessionId]
      if (isGroup && session.availability_slot_id) {
        const siblings = await GetSessionRequestsBySlot(
          session.availability_slot_id,
          session.mentor_id,
          session.session_date,
          session.start_time
        )
        allSessionIds = siblings.map((s) => s.id)
      }

      // Fetch feedback for all relevant session IDs in parallel, then deduplicate
      const rowArrays = await Promise.all(
        allSessionIds.map((id) =>
          GetFeedbackForSession(
            id,
            authUser.unique_id,
            session.mentor_id,
            session.session_type
          )
        )
      )
      const seen = new Set<number>()
      const rows = rowArrays.flat().filter((row) => {
        if (seen.has(row.id)) return false
        seen.add(row.id)
        return true
      })

      const feedback: FeedbackItem[] = rows.map((row) => {
        const firstName = row.first_name ?? ""
        const lastName = row.last_name ?? ""
        const name = `${firstName} ${lastName}`.trim() || "Unknown"
        const initials =
          `${firstName[0] ?? "?"}${lastName[0] ?? "?"}`.toUpperCase()
        return {
          id: row.id,
          rating: row.rating,
          comment: row.comment ?? null,
          visibility: (row.visibility ?? "public") as "public" | "private",
          submittedBy: {
            id: row.submitted_by,
            name,
            initials,
            role: row.professional_title ?? "",
            avatarUrl: row.profile_url ?? undefined
          },
          recipientId: row.recipient_id ?? null,
          isOwnFeedback: row.submitted_by === authUser.unique_id,
          createdAt: row.created_at ?? ""
        }
      })

      return { success: true, data: feedback }
    } catch (error) {
      console.error("GetEngagementFeedbackAction error:", error)
      return { error: "Failed to fetch feedback" }
    }
  }
)

/** Mentor suggests alternative slots to the mentee. */
interface SuggestNewSlotPayload {
  requestId: number
  slotIds: string[]
  suggestionMessage?: string
}

export const SuggestNewSlotAction = CreateServerAction(
  true,
  async (payload: SuggestNewSlotPayload) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { error: "Unauthorised" }

      if (!payload.slotIds?.length) {
        return { error: "At least one slot must be provided" }
      }

      const updated = await SuggestSlots(
        payload.requestId,
        authUser.unique_id,
        payload.slotIds,
        payload.suggestionMessage?.trim() || null
      )

      if (!updated) {
        return { error: "Request not found or cannot be updated" }
      }

      await notifySessionSlotSuggested(
        NotificationEvent.SESSION_SLOT_SUGGESTED,
        updated
      )
      await SendMentorSlotSuggestionNotification(updated)

      return { success: true, data: updated }
    } catch (error) {
      console.error("SuggestNewSlotAction error:", error)
      return { error: "Failed to suggest new slot" }
    }
  }
)

/** Mentee picks one of the suggested slots and resubmits the request. */
interface ResubmitSessionRequestPayload {
  requestId: number
  slotId: number
  sessionDate: string
  startTime: string
  endTime: string
}

export const ResubmitSessionRequestAction = CreateServerAction(
  true,
  async (payload: ResubmitSessionRequestPayload) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { error: "Unauthorised" }

      const existingRequest = await GetSessionRequestById(payload.requestId)
      if (!existingRequest) {
        return { error: "Request not found or cannot be resubmitted" }
      }

      // Same normalization as CreateSessionRequestAction — payload arrives
      // in the resubmitting mentee's own zone (MentorCalendar.tsx builds it
      // from viewer-zone-converted slot display); stored in the mentor's own
      // zone so this row stays comparable with every other request for them.
      // mentorId comes from the request row itself, not the client payload —
      // trusting the client here would let a spoofed mentorId convert these
      // times against the wrong mentor's zone.
      const menteeTimezone = authUser.profile?.timezone || DEFAULT_TIMEZONE
      const mentorProfile = await SearchUserProfile(existingRequest.mentor_id)
      const mentorTimezone = mentorProfile?.timezone || DEFAULT_TIMEZONE
      const startUtc = toUtcStorage(
        payload.sessionDate,
        payload.startTime,
        menteeTimezone
      )
      const endUtc = toUtcStorage(
        payload.sessionDate,
        payload.endTime,
        menteeTimezone
      )
      const mentorStart = splitUtcToLocal(startUtc, mentorTimezone)
      const mentorEnd = splitUtcToLocal(endUtc, mentorTimezone)

      const result = await ResubmitSessionRequest(
        payload.requestId,
        authUser.unique_id,
        payload.slotId,
        mentorStart.date,
        mentorStart.time,
        mentorEnd.time,
        startUtc,
        endUtc
      )

      if (!result) {
        return { error: "Request not found or cannot be resubmitted" }
      }

      // Notify mentor that mentee resubmitted
      const menteeName = `${authUser.first_name} ${authUser.last_name}`.trim()
      await SendSystemNotification({
        user_id: authUser.unique_id,
        receivers: [result.mentor_id as string],
        template: {
          title: "Mentee resubmitted a session request",
          body: `${menteeName} selected a new slot for "${result.topic}". Please review and respond.`,
          deep_link: createAbsoluteUrl(`/profile/session-requests`),
          icon: authUser.profile_url || ""
        }
      })

      return { success: true, data: result }
    } catch (error) {
      console.error("ResubmitSessionRequestAction error:", error)
      return { error: "Failed to resubmit session request" }
    }
  }
)

// ── Admin Analytics: Mentors / Sessions / Availability lists ───────────────

export const GetMentorsListAction = CreateServerAction(
  true,
  async (filters: MentorListFilters, page: number = 1, limit: number = 10) => {
    try {
      const rows = await GetMentorsList(filters, page, limit)

      const mentors: MentorListItem[] = rows.map((row) => ({
        id: row.user_id,
        name: `${row.first_name} ${row.last_name}`.trim(),
        email: row.email,
        linkedinUrl: row.linkedin_url,
        sessionsCompleted: Number(row.total_completed_sessions ?? 0)
      }))

      const total = rows.length > 0 ? Number(rows[0].total_count) : 0

      return {
        success: true,
        data: {
          mentors,
          pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
          } satisfies PaginationType
        }
      }
    } catch (error) {
      console.error("GetMentorsListAction error:", error)
      return { success: false, error: "Failed to fetch mentors" }
    }
  }
)

/** Super Admin only: every mentor matching the current filters, for CSV export — same query as GetMentorsListAction, just unpaginated. */
export const GetMentorsExportAction = CreateServerAction(
  true,
  async (filters: MentorListFilters) => {
    try {
      await getSuperAdmin()
      const rows = await GetMentorsList(filters, 1, EXPORT_ALL_LIMIT)

      const mentors: MentorListItem[] = rows.map((row) => ({
        id: row.user_id,
        name: `${row.first_name} ${row.last_name}`.trim(),
        email: row.email,
        linkedinUrl: row.linkedin_url,
        sessionsCompleted: Number(row.total_completed_sessions ?? 0)
      }))

      return { success: true, data: mentors }
    } catch (error) {
      console.error("GetMentorsExportAction error:", error)
      return { success: false, error: "Failed to export mentors" }
    }
  }
)

const toRating = (value: number | string | null) =>
  value === null ? null : Number(value)

/** Average rounded to 1 decimal (same as the list's SQL round(avg, 1)); null if none. */
const averageRating = (ratings: number[]) =>
  ratings.length
    ? Math.round(
        (ratings.reduce((sum, r) => sum + r, 0) / ratings.length) * 10
      ) / 10
    : null

/** One Sessions list row (a group session is one row; mentee = its first mentee). */
const toSessionListItem = (row: RawSessionListRow): SessionListItem => ({
  id: row.id,
  date: row.session_date,
  startTime: row.start_time,
  endTime: row.end_time,
  topic: row.topic,
  status: row.status,
  mentor: {
    id: row.mentor_id,
    name: `${row.mentor_first_name} ${row.mentor_last_name}`.trim(),
    email: row.mentor_email
  },
  mentee: {
    id: row.mentee_id,
    name: `${row.mentee_first_name} ${row.mentee_last_name}`.trim(),
    email: row.mentee_email
  },
  menteeCount: Number(row.mentee_count),
  mentees: (row.mentees ?? []).map((m) => ({
    ...m,
    rating: toRating(m.rating)
  })),
  ratings: {
    mentor: toRating(row.mentor_rating),
    mentee: toRating(row.mentee_rating)
  }
})

export const GetSessionsListAction = CreateServerAction(
  true,
  async (filters: SessionListFilters, page: number = 1, limit: number = 10) => {
    try {
      const rows = await GetSessionsList(filters, page, limit)

      const sessions: SessionListItem[] = rows.map(toSessionListItem)

      const total = rows.length > 0 ? Number(rows[0].total_count) : 0

      return {
        success: true,
        data: {
          sessions,
          pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
          } satisfies PaginationType
        }
      }
    } catch (error) {
      console.error("GetSessionsListAction error:", error)
      return { success: false, error: "Failed to fetch sessions" }
    }
  }
)

/** Super Admin only: every session matching the current filters, for CSV export — same query as GetSessionsListAction, just unpaginated. */
export const GetSessionsExportAction = CreateServerAction(
  true,
  async (filters: SessionListFilters) => {
    try {
      await getSuperAdmin()
      const rows = await GetSessionsList(filters, 1, EXPORT_ALL_LIMIT)

      const sessions: SessionListItem[] = rows.map(toSessionListItem)

      return { success: true, data: sessions }
    } catch (error) {
      console.error("GetSessionsExportAction error:", error)
      return { success: false, error: "Failed to export sessions" }
    }
  }
)

const toMinutesSinceMidnight = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}

export const GetSessionDetailsAction = CreateServerAction(
  true,
  async (sessionId: number) => {
    try {
      const result = await GetSessionById(sessionId)
      if (!result) return { success: false, error: "Session not found" }

      const {
        session,
        mentor,
        mentee,
        space,
        spaceChannelSlug,
        isSpaceArchived,
        status,
        mentees,
        feedback
      } = result

      const toEntry = (f: { rating: number; comment: string | null }) => ({
        rating: f.rating,
        comment: f.comment
      })

      const mentorToMentee = feedback.find(
        (f) => f.submitted_by === session.mentor_id
      )
      const menteeToMentor = feedback.find(
        (f) => f.submitted_by === session.mentee_id
      )

      // Every mentee of the session with their own feedback to the mentor
      // (a group session has several; a 1:1 has one).
      const menteesToMentor = mentees.map((m) => {
        const entry = feedback.find((f) => f.submitted_by === m.unique_id)
        return {
          mentee: {
            id: m.unique_id,
            name: `${m.first_name} ${m.last_name}`.trim(),
            email: m.email
          },
          entry: entry ? toEntry(entry) : null
        }
      })

      const data: SessionDetail = {
        id: session.id,
        date: session.session_date,
        startTime: session.start_time,
        endTime: session.end_time,
        topic: session.topic,
        status,
        durationMinutes:
          toMinutesSinceMidnight(session.end_time) -
          toMinutesSinceMidnight(session.start_time),
        sessionType: session.session_type,
        mentor: {
          id: mentor.unique_id,
          name: `${mentor.first_name} ${mentor.last_name}`.trim(),
          email: mentor.email
        },
        mentee: {
          id: mentee.unique_id,
          name: `${mentee.first_name} ${mentee.last_name}`.trim(),
          email: mentee.email
        },
        menteeCount: menteesToMentor.length,
        mentees: menteesToMentor.map((m) => ({
          ...m.mentee,
          rating: m.entry?.rating ?? null
        })),
        mentorProfessionalTitle: mentor.profile?.professional_title ?? null,
        mentorCompany: mentor.profile?.company ?? null,
        mentorSessionsCompleted: mentor.profile?.total_completed_sessions ?? 0,
        space: space
          ? {
              id: space.id,
              name: space.space_name,
              href: getSpaceBasePath(spaceChannelSlug, space.space_slug),
              isArchived: isSpaceArchived
            }
          : null,
        ratings: {
          mentor: mentorToMentee?.rating ?? null,
          // average of the mentees' ratings, as in the Sessions list
          mentee: averageRating(
            menteesToMentor.flatMap((m) => (m.entry ? [m.entry.rating] : []))
          )
        },
        feedback: {
          mentorToMentee: mentorToMentee ? toEntry(mentorToMentee) : null,
          menteeToMentor: menteeToMentor ? toEntry(menteeToMentor) : null,
          menteesToMentor
        }
      }

      return { success: true, data }
    } catch (error) {
      console.error("GetSessionDetailsAction error:", error)
      return { success: false, error: "Failed to fetch session details" }
    }
  }
)

/** Super Admin only — unique mentees with at least one completed session
 * (see GetEngagedMenteesList). Backs the "Total mentees" card and its list;
 * live, not from the report snapshot. */
export const GetEngagedMenteesListAction = CreateServerAction(
  true,
  async (
    search?: string,
    page: number = 1,
    limit: number = ENGAGED_MENTEES_PAGE_LIMIT
  ) => {
    try {
      await getSuperAdmin()
      const rows = await GetEngagedMenteesList(search, page, limit)

      const mentees: EngagedMenteeItem[] = rows.map((row) => ({
        id: row.user_id,
        name: `${row.first_name} ${row.last_name}`.trim(),
        email: row.email,
        avatarUrl: row.profile_url,
        institute: row.institute,
        degree: row.degree,
        completedSessions: Number(row.completed_sessions),
        mentorsCount: Number(row.mentors_count),
        lastSessionDate: row.last_session_date
      }))

      const total = rows.length > 0 ? Number(rows[0].total_count) : 0

      return {
        success: true,
        data: {
          mentees,
          pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
          } satisfies PaginationType
        }
      }
    } catch (error) {
      console.error("GetEngagedMenteesListAction error:", error)
      return { success: false, error: "Failed to fetch mentees" }
    }
  }
)

/**
 * Every remaining occurrence of every active availability slot, nearest
 * first. Single source of truth for "what counts as an open, not-yet-expired
 * slot" — both the live Availability Slots list/modal and the Mentorship
 * report module's `availability.total_slots` KPI are built from this same
 * expansion, so the count and the list can never drift apart.
 *
 * Expansion: date-only math via expandOccurrences, capped at 1 year out for
 * open-ended recurring slots (same cap as getRepeatUntilOptions in
 * mentorCalendarUtils.ts), so a daily/weekly slot counts as many active
 * slots, matching what the mentor's own calendar view shows per-day.
 * Time-of-day: if a slot's first remaining occurrence is today but its start
 * time has already passed, expansion starts from tomorrow instead.
 *
 * start_time/end_time come back from GetAvailabilitySlotsList as raw UTC
 * datetimes — converted here to each mentor's own local "HH:mm" (via their
 * profile.timezone) before any of the date-only expansion math below runs.
 */
async function getUpcomingAvailabilityOccurrences() {
  const rawRows = await GetAvailabilitySlotsList()
  const rows = rawRows.map((row) => {
    const timezone = row.timezone || DEFAULT_TIMEZONE
    return {
      ...row,
      start_time: splitUtcToLocal(row.start_time, timezone).time,
      end_time: splitUtcToLocal(row.end_time, timezone).time
    }
  })
  const now = moment()
  const todayStr = now.format("YYYY-MM-DD")
  const tomorrowStr = now.clone().add(1, "day").format("YYYY-MM-DD")

  return rows
    .flatMap((row) => {
      const pattern = {
        date: row.date,
        repeat_type: row.repeat_type,
        repeat_end_date: row.repeat_end_date
      }

      let firstDate = nextOccurrenceDate(pattern, todayStr)
      if (!firstDate) return []

      const firstDateTime = moment(
        `${firstDate} ${row.start_time}`,
        "YYYY-MM-DD HH:mm"
      )
      if (firstDateTime.isBefore(now)) {
        firstDate = nextOccurrenceDate(pattern, tomorrowStr)
        if (!firstDate) return []
      }

      return expandOccurrences(pattern, firstDate).map((occDate) => ({
        row,
        occDate,
        occDateTime: moment(`${occDate} ${row.start_time}`, "YYYY-MM-DD HH:mm")
      }))
    })
    .sort((a, b) => a.occDateTime.valueOf() - b.occDateTime.valueOf())
}

/** Total count of upcoming availability slot occurrences, for the
 * Mentorship report module's `availability.total_slots` KPI. */
export async function GetAvailabilityTotalSlotsCount(): Promise<number> {
  const upcoming = await getUpcomingAvailabilityOccurrences()
  return upcoming.length
}

export const GetAvailabilitySlotsListAction = CreateServerAction(
  true,
  async (page: number = 1, limit: number = 10) => {
    try {
      const upcoming = await getUpcomingAvailabilityOccurrences()

      // Group by mentor. `upcoming` is already sorted nearest-first, and a
      // Map keeps first-insertion order, so the group a mentor is first seen
      // in already holds their nearest slot, and `groups.values()` is
      // already mentor-sorted by nearest upcoming slot — no second sort.
      const groups = new Map<string, MentorAvailabilityGroup>()
      for (const { row, occDate } of upcoming) {
        const slot: AvailabilitySlotItem = {
          id: row.id,
          date: occDate,
          startTime: row.start_time,
          endTime: row.end_time,
          sessionType: row.session_type,
          repeatType: row.repeat_type
        }

        const existing = groups.get(row.mentor_id)
        if (existing) {
          existing.slots.push(slot)
          existing.totalSlots += 1
        } else {
          groups.set(row.mentor_id, {
            mentorId: row.mentor_id,
            mentorName:
              `${row.mentor_first_name} ${row.mentor_last_name}`.trim(),
            mentorEmail: row.mentor_email,
            totalSlots: 1,
            slots: [slot]
          })
        }
      }

      const mentors = Array.from(groups.values())
      const total = mentors.length
      const offset = (page - 1) * limit
      const paged = mentors.slice(offset, offset + limit)

      return {
        success: true,
        data: {
          mentors: paged,
          pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
          } satisfies PaginationType
        }
      }
    } catch (error) {
      console.error("GetAvailabilitySlotsListAction error:", error)
      return { success: false, error: "Failed to fetch availability slots" }
    }
  }
)

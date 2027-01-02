export type MentorListStatusFilter = "total" | "active" | "verified"

export interface MentorListFilters {
  status: MentorListStatusFilter
  search?: string
}

export interface RawMentorListRow {
  user_id: string
  first_name: string
  last_name: string
  email: string
  linkedin_url: string | null
  total_completed_sessions: number | string | null
  total_count: number | string
}

export interface MentorListItem {
  id: string
  name: string
  email: string
  linkedinUrl: string | null
  sessionsCompleted: number
}

/**
 * Admin session status. upcoming = accepted, start time not reached yet;
 * overdue = accepted, start time passed, not completed (attendance/feedback
 * missing); pending = not accepted yet.
 */
export type SessionListStatusFilter =
  | "completed"
  | "upcoming"
  | "overdue"
  | "pending"
  | "rejected"

export interface SessionListFilters {
  status?: SessionListStatusFilter
  search?: string
}

export interface RawSessionListRow {
  id: number
  session_date: string
  start_time: string
  end_time: string
  session_type: string
  topic: string
  status: SessionListStatusFilter
  mentor_id: string
  mentor_first_name: string
  mentor_last_name: string
  mentor_email: string
  mentee_id: string
  mentee_first_name: string
  mentee_last_name: string
  mentee_email: string
  /** Mentees in the session (> 1 for a group session); mentee_* is the first. */
  mentee_count: number | string
  /** Every mentee of the session with their own rating, first mentee first. */
  mentees: SessionMenteeInfo[] | null
  mentor_rating: number | string | null
  /** Average of the mentees' ratings (the one rating for a 1:1). */
  mentee_rating: number | string | null
  total_count: number | string
}

export interface RawEngagedMenteeRow {
  user_id: string
  first_name: string
  last_name: string
  email: string
  profile_url: string | null
  institute: string | null
  degree: string | null
  completed_sessions: number | string
  mentors_count: number | string
  last_session_date: string | null
  total_count: number | string
}

/** A user who has at least one completed mentorship session as mentee. */
export interface EngagedMenteeItem {
  id: string
  name: string
  email: string
  avatarUrl: string | null
  institute: string | null
  degree: string | null
  completedSessions: number
  mentorsCount: number
  lastSessionDate: string | null
}

export interface SessionPartyInfo {
  id: string
  name: string
  email: string
}

/** A session's mentee with their own rating of the session (null = no feedback yet). */
export interface SessionMenteeInfo extends SessionPartyInfo {
  rating: number | null
}

export interface SessionListItem {
  id: number
  date: string
  startTime: string
  endTime: string
  mentor: SessionPartyInfo
  /** First mentee of the session; see menteeCount for group sessions. */
  mentee: SessionPartyInfo
  /** Number of mentees (> 1 for a group session). */
  menteeCount: number
  /** Every mentee of the session (one for a 1:1) with their own rating, first mentee first. */
  mentees: SessionMenteeInfo[]
  topic: string
  status: SessionListStatusFilter
  ratings: {
    mentor: number | null
    /** Average of the mentees' ratings (the one rating for a 1:1). */
    mentee: number | null
  }
}

export interface SessionFeedbackEntry {
  rating: number
  comment: string | null
}

export interface SessionDetail extends SessionListItem {
  durationMinutes: number
  sessionType: string
  mentorProfessionalTitle: string | null
  mentorCompany: string | null
  mentorSessionsCompleted: number
  /** Mentorship space linked to the session; null when none is linked. */
  space: {
    id: string
    name: string
    href: string
    isArchived: boolean
  } | null
  feedback: {
    /** The mentor's feedback (group-wide for a group session). */
    mentorToMentee: SessionFeedbackEntry | null
    /** The first mentee's feedback (the only one for a 1:1). */
    menteeToMentor: SessionFeedbackEntry | null
    /** Each mentee's feedback to the mentor, in the same order as `mentees`. */
    menteesToMentor: {
      mentee: SessionPartyInfo
      entry: SessionFeedbackEntry | null
    }[]
  }
}

export interface RawAvailabilitySlotRow {
  id: number
  mentor_id: string
  mentor_first_name: string
  mentor_last_name: string
  mentor_email: string
  date: string
  /** Raw UTC datetime string — convert to the mentor's local time-of-day
   * using `timezone` before treating this as a wall-clock "HH:mm". */
  start_time: string
  end_time: string
  session_type: string
  repeat_type: string
  repeat_end_date: string | null
  /** The mentor's own profile.timezone, defaults applied by callers. */
  timezone: string | null
}

/** `date` is the slot's next upcoming occurrence (computed), not necessarily
 * the raw stored anchor date of a recurring series. */
export interface AvailabilitySlotItem {
  id: number
  date: string
  startTime: string
  endTime: string
  sessionType: string
  repeatType: string
}

/** One mentor with every active, not-yet-expired slot they have, nearest
 * occurrence first (slots[0]). */
export interface MentorAvailabilityGroup {
  mentorId: string
  mentorName: string
  mentorEmail: string
  totalSlots: number
  slots: AvailabilitySlotItem[]
}

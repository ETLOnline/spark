import { MilestoneStatus } from "@/src/types/Milestone/Milestone"
import { PaginationType } from "@/src/components/common/types/pagination.type"

/** Filter applied to the admin Advisors list; each maps to one KPI card. */
export const ADVISOR_FILTERS = ["all", "active", "verified"] as const
export type AdvisorFilter = (typeof ADVISOR_FILTERS)[number]

/**
 * Status of an advisory request from one advisor's point of view (see
 * advisorRequestStatusSql in db/data-access/advisors/query.ts).
 */
export const ADVISOR_REQUEST_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "expired"
] as const
export type AdvisorRequestViewStatus = (typeof ADVISOR_REQUEST_STATUSES)[number]

/** Advisory requests routed to one advisor, per status. */
export type AdvisorRequestCounts = Record<AdvisorRequestViewStatus, number> & {
  total: number
}

/** One row of the admin Advisors list. */
export type AdminAdvisorRow = {
  id: string
  name: string
  email: string
  linkedinUrl: string | null
  /** The advisor's domain tags. */
  domains: string[]
  activeProjects: number
  completedProjects: number
  requestCounts: AdvisorRequestCounts
}

/** One advisory request routed to an advisor (admin advisor requests page). */
export type AdminAdvisorRequestRow = {
  id: string
  studentName: string
  projectTitle: string
  domain: string | null
  status: AdvisorRequestViewStatus
  /** ISO date the request was submitted. */
  submittedAt: string | null
  communityName: string | null
  channelName: string | null
  spaceName: string | null
  /** Link to the request's space; null when the space no longer exists. */
  spaceHref: string | null
}

/** The admin advisor requests page: one page of requests plus the advisor and per-status counts. */
export type AdminAdvisorRequestsPage =
  PaginatedResult<AdminAdvisorRequestRow> & {
    advisorName: string | null
    counts: AdvisorRequestCounts
  }

/** One row of the admin Projects Completed list. An FYP project is a space. */
export type AdminCompletedProjectRow = {
  spaceId: string
  title: string
  advisorName: string | null
  students: string[]
  communityName: string | null
  channelName: string | null
  spaceName: string
  /** ISO date the project's last milestone was verified. */
  completedAt: string
}

export type PaginatedResult<T> = {
  rows: T[]
  pagination: PaginationType
}

export type AdminProjectMilestone = {
  /** fyp_milestones.id is a UUID. */
  id: string
  name: string
  status: MilestoneStatus
  startDate: string | null
  endDate: string | null
  files: {
    id: number
    name: string
    url: string
    type: "image" | "file" | "link"
  }[]
}

/**
 * A closure feedback rating, as it is mirrored to profiles (recommendations):
 * who submitted it, the partner rating and when.
 */
export type AdminClosureRating = {
  submittedBy: string
  rating: number
  submittedAt: string
}

export type AdminFypProjectDetails = {
  spaceId: string
  title: string
  domain: string | null
  communityName: string | null
  channelName: string | null
  spaceName: string
  completedAt: string | null
  advisor: {
    id: string
    name: string
    email: string
    linkedinUrl: string | null
    domains: string[]
  } | null
  students: { name: string; registrationNumber: string }[]
  milestones: AdminProjectMilestone[]
  /** Rating the advisor gave the student group; null when not submitted. */
  advisorFeedback: AdminClosureRating | null
  /**
   * Ratings from students in the group, one per submitter. Empty when no
   * student has submitted. (group_members only stores names, not user ids,
   * so a submission can't be matched back to a listed member.)
   */
  studentFeedback: AdminClosureRating[]
}

import { FileText, Image as ImageIcon, Link2 } from "lucide-react"
import {
  AdvisorFilter,
  AdvisorRequestViewStatus,
  PaginatedResult
} from "@/src/types/Advisors/AdminAdvisors"

export const ADVISOR_PAGE_SIZE = 10

/** An empty page of results, shown while the first page loads or after an error. */
export const emptyPage = <T>(page: number): PaginatedResult<T> => ({
  rows: [],
  pagination: { total: 0, page, limit: ADVISOR_PAGE_SIZE, totalPages: 0 }
})

/** Makes a stored URL safe to use as an external href ("linkedin.com/in/x" → "https://linkedin.com/in/x"). */
export const toExternalUrl = (url: string) =>
  /^https?:\/\//i.test(url) ? url : `https://${url}`

const BASE = "/admin/analytics/advisors"

export const ADVISOR_ROUTES = {
  overview: BASE,
  /** The overview page with its advisors table filtered. */
  filtered: (filter: AdvisorFilter) => `${BASE}?filter=${filter}`,
  projects: `${BASE}/projects`,
  project: (spaceId: string) => `${BASE}/projects/${spaceId}`,
  /** Advisory requests routed to one advisor, optionally pre-filtered by status. */
  requests: (advisorId: string, status?: AdvisorRequestViewStatus) =>
    `${BASE}/requests/${advisorId}${status ? `?status=${status}` : ""}`
}

/** Text link style for names/titles in the drill-down tables (readable on white). */
export const DRILLDOWN_LINK_CLASS =
  "font-medium text-teal-700 dark:text-teal-400 underline underline-offset-2 hover:text-teal-800 dark:hover:text-teal-300"

/** Same padding/rhythm as AnalyticsPage, for pages that render their own header. */
export const DRILLDOWN_PAGE_CLASS =
  "flex flex-col gap-4 sm:gap-6 p-1 py-4 sm:p-4 lg:p-6 w-full min-w-0"

export const ADVISOR_FILTER_DESCRIPTIONS: Record<AdvisorFilter, string> = {
  all: "Every registered FYP advisor",
  active: "Advisors on at least one ongoing project",
  verified: "Advisors with a verified profile"
}

export const ADVISOR_FILTER_TITLES: Record<AdvisorFilter, string> = {
  all: "All Advisors",
  active: "Active Advisors",
  verified: "Verified Advisors"
}

/** Columns of the advisors table (AdvisorsTable). */
export const ADVISOR_TABLE_COLUMNS = [
  { label: "Name" },
  { label: "Email" },
  { label: "LinkedIn URL" },
  { label: "Domain" },
  { label: "Active projects", numeric: true },
  { label: "Completed projects", numeric: true },
  { label: "Advisory requests" }
]

/** Label + badge classes per advisory request status (advisor's point of view). */
export const ADVISOR_REQUEST_STATUS_META: Record<
  AdvisorRequestViewStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "Pending",
    badgeClass:
      "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
  },
  accepted: {
    label: "Accepted",
    badgeClass:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
  },
  rejected: {
    label: "Rejected",
    badgeClass: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300"
  },
  expired: {
    label: "Expired",
    badgeClass: "bg-muted text-muted-foreground"
  }
}

/** Columns of the advisor requests table (AdvisorRequestsView). */
export const ADVISOR_REQUEST_COLUMNS = [
  "Student",
  "Project title",
  "Domain",
  "Status",
  "Submitted ↓",
  "Community",
  "Channel",
  "Space",
  "Action"
]

/** Columns of the Projects Completed table (CompletedProjectsView). */
export const COMPLETED_PROJECT_COLUMNS = [
  "Project title",
  "Advisor",
  "Students",
  "Community / Channel / Space",
  "Completion date ↓"
]

/** DomainChips: two short domains fit side by side in the column; longer names show one. */
export const MAX_CHARS_FOR_TWO = 28

/** DomainChips: class for each domain chip. */
export const CHIP_CLASS = "font-normal max-w-[11rem] truncate"

/** Icon per milestone file type (ProjectDetailsView). */
export const FILE_ICONS = {
  file: FileText,
  image: ImageIcon,
  link: Link2
} as const

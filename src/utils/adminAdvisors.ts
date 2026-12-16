import {
  ADVISOR_FILTERS,
  AdvisorFilter,
  ADVISOR_REQUEST_STATUSES,
  AdvisorRequestViewStatus
} from "@/src/types/Advisors/AdminAdvisors"

/** Narrows an unknown value (e.g. a URL search param) to an AdvisorFilter. */
export const isAdvisorFilter = (value: unknown): value is AdvisorFilter =>
  typeof value === "string" &&
  (ADVISOR_FILTERS as readonly string[]).includes(value)

/** Narrows an unknown value (e.g. a URL search param) to an AdvisorRequestViewStatus. */
export const isAdvisorRequestStatus = (
  value: unknown
): value is AdvisorRequestViewStatus =>
  typeof value === "string" &&
  (ADVISOR_REQUEST_STATUSES as readonly string[]).includes(value)

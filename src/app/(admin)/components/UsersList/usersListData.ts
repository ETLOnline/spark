// Types and display config for the admin Users list

export type UserVerification = "verified" | "unverified"

export type UserProfileStatus = "completed" | "incomplete"

// Single-select options for the Filters drawer. "all" = no filter.
export const USER_VERIFICATION_OPTIONS: {
  value: "all" | UserVerification
  label: string
}[] = [
  { value: "all", label: "All" },
  { value: "verified", label: "Verified" },
  { value: "unverified", label: "Unverified" }
]

export const USER_PROFILE_STATUS_OPTIONS: {
  value: "all" | UserProfileStatus
  label: string
}[] = [
  { value: "all", label: "All" },
  { value: "completed", label: "Completed" },
  { value: "incomplete", label: "Incomplete" }
]

export type UsersListFilters = {
  verification: "all" | UserVerification
  profileStatus: "all" | UserProfileStatus
}

// No filter at all — the table's starting value and what "Clear Filters" resets to
export const EMPTY_USERS_LIST_FILTERS: UsersListFilters = {
  verification: "all",
  profileStatus: "all"
}

export const USER_VERIFICATION_BADGES: Record<
  UserVerification,
  { label: string; className: string }
> = {
  verified: {
    label: "Verified",
    className:
      "border-transparent bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
  },
  unverified: {
    label: "Unverified",
    className: "border-transparent bg-muted text-muted-foreground"
  }
}

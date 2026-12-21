"use server"

import { CreateServerAction } from ".."
import { AuthUserAction } from "../User/AuthUserAction"
import {
  FormatUserName,
  getSpaceBasePath,
  isSuperAdmin
} from "@/src/utils/helpers"
import {
  GetAdminAdvisorName,
  GetAdminAdvisorRequests,
  GetAdminAdvisorsList,
  GetAdvisorRequestCounts,
  GetAdminCompletedFypProjects,
  GetAdminFypFeedback,
  GetAdminFypMilestones,
  GetAdminFypProject
} from "@/src/db/data-access/advisors/query"
import {
  AdminAdvisorRequestsPage,
  AdminAdvisorRow,
  AdminClosureRating,
  AdminCompletedProjectRow,
  AdminFypProjectDetails,
  AdminProjectMilestone,
  AdvisorFilter,
  PaginatedResult
} from "@/src/types/Advisors/AdminAdvisors"
import { GetAdvisorRequestById } from "@/src/db/data-access/advisor-requests/query"
import { MilestoneStatus } from "@/src/types/Milestone/Milestone"
import {
  isAdvisorFilter,
  isAdvisorRequestStatus
} from "@/src/utils/adminAdvisors"
import { EXPORT_ALL_LIMIT } from "@/src/utils/constants"

// Read-only data behind the advisor KPI cards on /admin/analytics/advisors.

/** Standard page size for the admin advisor lists. */
const DEFAULT_PAGE_SIZE = 10
const PAGE_SIZE_MAX = 50

type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }

// Only super admins can see advisor analytics.
const getSuperAdmin = async () => {
  const user = await AuthUserAction()
  if (!user || !(await isSuperAdmin(user))) {
    throw new Error("Forbidden", { cause: 403 })
  }
  return user
}

const fullName = (first: string | null, last: string | null) =>
  FormatUserName(first ?? "", last ?? "")

/** DB timestamps are stored as text (e.g. "2026-09-17 19:10:53.5+05"); returns ISO or null. */
const toIso = (value: Date | string | null | undefined) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

const normalizePaging = (page: number, limit = DEFAULT_PAGE_SIZE) => ({
  page: Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1,
  limit:
    Number.isFinite(limit) && limit >= 1
      ? Math.min(Math.floor(limit), PAGE_SIZE_MAX)
      : DEFAULT_PAGE_SIZE
})

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

// ─── Advisors list ───────────────────────────────────────────────────────────

export const GetAdminAdvisorsListAction = CreateServerAction(
  true,
  async (input: {
    filter: AdvisorFilter
    search?: string
    page: number
    limit?: number
  }): Promise<ActionResult<PaginatedResult<AdminAdvisorRow>>> => {
    try {
      await getSuperAdmin()
      const filter = isAdvisorFilter(input.filter) ? input.filter : "all"
      const { page, limit } = normalizePaging(input.page, input.limit)

      const { advisors, pagination } = await GetAdminAdvisorsList({
        filter,
        search: input.search,
        page,
        limit
      })

      return {
        success: true,
        data: {
          rows: advisors.map((r) => ({
            id: r.id,
            name: fullName(r.firstName, r.lastName) || r.email,
            email: r.email,
            linkedinUrl: r.linkedinUrl,
            domains: r.domains,
            activeProjects: Number(r.activeProjects),
            completedProjects: Number(r.completedProjects),
            requestCounts: r.requestCounts
          })),
          pagination
        }
      }
    } catch (error) {
      console.error("Error in GetAdminAdvisorsListAction:", error)
      return {
        success: false,
        error: errorMessage(error, "Failed to fetch advisors")
      }
    }
  }
)

/** Every advisor matching the current filter/search, for CSV export — same query as GetAdminAdvisorsListAction, just unpaginated. */
export const GetAdminAdvisorsExportAction = CreateServerAction(
  true,
  async (input: {
    filter: AdvisorFilter
    search?: string
  }): Promise<ActionResult<AdminAdvisorRow[]>> => {
    try {
      await getSuperAdmin()
      const filter = isAdvisorFilter(input.filter) ? input.filter : "all"

      const { advisors } = await GetAdminAdvisorsList({
        filter,
        search: input.search,
        page: 1,
        limit: EXPORT_ALL_LIMIT
      })

      return {
        success: true,
        data: advisors.map((r) => ({
          id: r.id,
          name: fullName(r.firstName, r.lastName) || r.email,
          email: r.email,
          linkedinUrl: r.linkedinUrl,
          domains: r.domains,
          activeProjects: Number(r.activeProjects),
          completedProjects: Number(r.completedProjects),
          requestCounts: r.requestCounts
        }))
      }
    } catch (error) {
      console.error("Error in GetAdminAdvisorsExportAction:", error)
      return {
        success: false,
        error: errorMessage(error, "Failed to export advisors")
      }
    }
  }
)

// ─── Advisory requests of one advisor (read-only) ────────────────────────────

export const GetAdminAdvisorRequestsAction = CreateServerAction(
  true,
  async (input: {
    advisorId: string
    status?: string | null
    page: number
    limit?: number
  }): Promise<ActionResult<AdminAdvisorRequestsPage>> => {
    try {
      await getSuperAdmin()
      if (!input.advisorId) throw new Error("Advisor id is required")
      const status = isAdvisorRequestStatus(input.status)
        ? input.status
        : undefined
      const { page, limit } = normalizePaging(input.page, input.limit)

      const [{ requests, pagination }, counts, advisor] = await Promise.all([
        GetAdminAdvisorRequests({
          advisorId: input.advisorId,
          status,
          page,
          limit
        }),
        GetAdvisorRequestCounts([input.advisorId]),
        GetAdminAdvisorName(input.advisorId)
      ])

      return {
        success: true,
        data: {
          advisorName: advisor
            ? fullName(advisor.first_name, advisor.last_name) || advisor.email
            : null,
          counts: counts.get(input.advisorId) ?? {
            total: 0,
            pending: 0,
            accepted: 0,
            rejected: 0,
            expired: 0
          },
          rows: requests.map((r) => ({
            id: r.id,
            studentName:
              fullName(r.studentFirstName, r.studentLastName) ||
              r.studentEmail ||
              "Unknown student",
            projectTitle: r.fypTitle,
            domain: r.domain,
            status: r.status,
            submittedAt: toIso(r.createdAt),
            communityName: r.communityName,
            channelName: r.channelName,
            spaceName: r.spaceName,
            spaceHref: r.spaceSlug
              ? getSpaceBasePath(r.channelSlug, r.spaceSlug)
              : null
          })),
          pagination
        }
      }
    } catch (error) {
      console.error("Error in GetAdminAdvisorRequestsAction:", error)
      return {
        success: false,
        error: errorMessage(error, "Failed to fetch advisory requests")
      }
    }
  }
)

/** The advisor's display name (breadcrumbs), or null when it can't be loaded. */
export const GetAdminAdvisorNameAction = CreateServerAction(
  true,
  async (advisorId: string): Promise<string | null> => {
    try {
      await getSuperAdmin()
      const advisor = await GetAdminAdvisorName(advisorId)
      return advisor
        ? fullName(advisor.first_name, advisor.last_name) || advisor.email
        : null
    } catch (error) {
      console.error("Error in GetAdminAdvisorNameAction:", error)
      return null
    }
  }
)

/**
 * Full request (same shape the advisor's own request details dialog uses),
 * only when it is routed to the given advisor. Read-only.
 */
export const GetAdminAdvisorRequestDetailsAction = CreateServerAction(
  true,
  async (input: { requestId: string; advisorId: string }) => {
    try {
      await getSuperAdmin()
      const request = await GetAdvisorRequestById(input.requestId)
      if (!request || !(request.advisor_ids ?? []).includes(input.advisorId))
        return { success: false as const, error: "Request not found." }
      return { success: true as const, data: request }
    } catch (error) {
      console.error("Error in GetAdminAdvisorRequestDetailsAction:", error)
      return {
        success: false as const,
        error: errorMessage(error, "Failed to fetch request details")
      }
    }
  }
)

// ─── Completed projects ──────────────────────────────────────────────────────

export const GetAdminCompletedProjectsAction = CreateServerAction(
  true,
  async (input: {
    search?: string
    page: number
    limit?: number
  }): Promise<ActionResult<PaginatedResult<AdminCompletedProjectRow>>> => {
    try {
      await getSuperAdmin()
      const { page, limit } = normalizePaging(input.page, input.limit)

      const { projects, pagination } = await GetAdminCompletedFypProjects({
        search: input.search,
        page,
        limit
      })

      return {
        success: true,
        data: {
          rows: projects.map((r) => ({
            spaceId: r.spaceId,
            title: r.requestTitle ?? r.spaceName,
            advisorName:
              fullName(r.advisorFirstName, r.advisorLastName) || null,
            students: (r.groupMembers ?? []).map((m) => m.name),
            communityName: r.communityName,
            channelName: r.channelName,
            spaceName: r.spaceName,
            completedAt: toIso(r.completedAt) ?? ""
          })),
          pagination
        }
      }
    } catch (error) {
      console.error("Error in GetAdminCompletedProjectsAction:", error)
      return {
        success: false,
        error: errorMessage(error, "Failed to fetch completed projects")
      }
    }
  }
)

/** Every completed FYP project matching the current search, for CSV export — same query as GetAdminCompletedProjectsAction, just unpaginated. */
export const GetAdminCompletedProjectsExportAction = CreateServerAction(
  true,
  async (input: {
    search?: string
  }): Promise<ActionResult<AdminCompletedProjectRow[]>> => {
    try {
      await getSuperAdmin()

      const { projects } = await GetAdminCompletedFypProjects({
        search: input.search,
        page: 1,
        limit: EXPORT_ALL_LIMIT
      })

      return {
        success: true,
        data: projects.map((r) => ({
          spaceId: r.spaceId,
          title: r.requestTitle ?? r.spaceName,
          advisorName: fullName(r.advisorFirstName, r.advisorLastName) || null,
          students: (r.groupMembers ?? []).map((m) => m.name),
          communityName: r.communityName,
          channelName: r.channelName,
          spaceName: r.spaceName,
          completedAt: toIso(r.completedAt) ?? ""
        }))
      }
    } catch (error) {
      console.error("Error in GetAdminCompletedProjectsExportAction:", error)
      return {
        success: false,
        error: errorMessage(error, "Failed to export completed projects")
      }
    }
  }
)

// ─── Project title (breadcrumbs) ─────────────────────────────────────────────

/** The project's display title, or null when it can't be loaded. */
export const GetAdminFypProjectTitleAction = CreateServerAction(
  true,
  async (spaceId: string): Promise<string | null> => {
    try {
      await getSuperAdmin()
      const project = await GetAdminFypProject(spaceId)
      return project ? (project.requestTitle ?? project.spaceName) : null
    } catch (error) {
      console.error("Error in GetAdminFypProjectTitleAction:", error)
      return null
    }
  }
)

// ─── Project details ─────────────────────────────────────────────────────────

export const GetAdminFypProjectDetailsAction = CreateServerAction(
  true,
  async (
    spaceId: string
  ): Promise<ActionResult<AdminFypProjectDetails | null>> => {
    try {
      await getSuperAdmin()

      const [project, milestoneRows, feedbackRows] = await Promise.all([
        GetAdminFypProject(spaceId),
        GetAdminFypMilestones(spaceId),
        GetAdminFypFeedback(spaceId)
      ])

      if (!project) return { success: true, data: null }

      const milestones: AdminProjectMilestone[] = milestoneRows.map((m) => ({
        id: m.id,
        name: m.name,
        status: m.status as MilestoneStatus,
        startDate: m.start_date,
        endDate: m.end_date,
        files: m.artifacts
          .map((a) => {
            const type =
              a.type as AdminProjectMilestone["files"][number]["type"]
            return type === "link"
              ? { id: a.id, type, name: a.url ?? "Link", url: a.url ?? "" }
              : {
                  id: a.id,
                  type,
                  name: a.file?.file_name ?? "File",
                  url: a.file?.file_path ?? ""
                }
          })
          .filter((f) => f.url)
      }))

      const toRating = (
        f: (typeof feedbackRows)[number]
      ): AdminClosureRating => ({
        submittedBy:
          fullName(
            f.submittedBy?.first_name ?? null,
            f.submittedBy?.last_name ?? null
          ) || "Unknown user",
        rating: f.partner_rating,
        submittedAt: toIso(f.created_at) ?? ""
      })

      // Advisor = the assigned advisor's submission; everyone else is a student.
      const { advisor } = project
      const advisorRow = advisor
        ? feedbackRows.find((f) => f.submitted_by === advisor.id)
        : undefined

      // Milestones are in display order, so the last one decides completion.
      const lastMilestone = milestoneRows.at(-1)
      const studentRows = feedbackRows.filter((f) => f !== advisorRow)

      const data: AdminFypProjectDetails = {
        spaceId: project.spaceId,
        title: project.requestTitle ?? project.spaceName,
        domain: project.domain,
        communityName: project.communityName,
        channelName: project.channelName,
        spaceName: project.spaceName,
        completedAt:
          lastMilestone?.status === MilestoneStatus.VERIFIED
            ? toIso(lastMilestone.updated_at ?? lastMilestone.created_at)
            : null,
        advisor: advisor
          ? {
              id: advisor.id,
              name:
                fullName(advisor.firstName, advisor.lastName) ||
                advisor.email ||
                "Unknown advisor",
              email: advisor.email ?? "",
              linkedinUrl: advisor.linkedinUrl,
              domains: advisor.domains
            }
          : null,
        students: (project.groupMembers ?? []).map((m) => ({
          name: m.name,
          registrationNumber: m.registration_number
        })),
        milestones,
        advisorFeedback: advisorRow ? toRating(advisorRow) : null,
        studentFeedback: studentRows.map(toRating)
      }

      return { success: true, data }
    } catch (error) {
      console.error("Error in GetAdminFypProjectDetailsAction:", error)
      return {
        success: false,
        error: errorMessage(error, "Failed to fetch project details")
      }
    }
  }
)

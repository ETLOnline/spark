"use server"

import { clerkClient } from "@clerk/nextjs/server"
import {
  GetAdminUsers,
  GetAdminUsersFilters,
  SetUserDisabled
} from "@/src/db/data-access/admin/users/query"
import { SelectUserByUniqueId } from "@/src/db/data-access/user/query"
import {
  getAllGlobalRoles,
  replaceUserGlobalRole
} from "@/src/db/data-access/roles/query"
import pusherServer from "@/src/services/realtime/pusherServer"
import { CreateServerAction } from ".."
import { AuthUserAction } from "../User/AuthUserAction"
import { isSuperAdmin } from "@/src/utils/helpers"
import { EXPORT_ALL_LIMIT } from "@/src/utils/constants"

// Only super admins can list, disable and enable users
const getSuperAdmin = async () => {
  const user = await AuthUserAction()
  if (!user || !(await isSuperAdmin(user))) {
    throw new Error("Forbidden", { cause: 403 })
  }
  return user
}

/** Clerk's List Users endpoint caps `limit` at 500 per call, so a page of
 * users is always one call, but an export's full result set needs chunking. */
const CLERK_BATCH_SIZE = 500

/** Last active is not stored in our DB, so it comes from Clerk, matched by external_auth_id. */
async function attachLastActive<T extends { external_auth_id: string }>(
  users: T[]
): Promise<(T & { lastActive: string | null })[]> {
  if (!users.length) return []

  const clerk = await clerkClient()
  const chunks: T[][] = []
  for (let i = 0; i < users.length; i += CLERK_BATCH_SIZE) {
    chunks.push(users.slice(i, i + CLERK_BATCH_SIZE))
  }

  const clerkUsers = (
    await Promise.all(
      chunks.map(async (chunk) => {
        const { data } = await clerk.users.getUserList({
          userId: chunk.map((u) => u.external_auth_id),
          limit: chunk.length
        })
        return data
      })
    )
  ).flat()

  return users.map((user) => {
    const lastActiveAt = clerkUsers.find(
      (c) => c.id === user.external_auth_id
    )?.lastActiveAt
    return {
      ...user,
      lastActive: lastActiveAt ? new Date(lastActiveAt).toISOString() : null
    }
  })
}

// Users list for the admin Users page (super admins only)
export const GetAdminUsersAction = CreateServerAction(
  true,
  async (filters: GetAdminUsersFilters) => {
    try {
      await getSuperAdmin()

      const { users, pagination } = await GetAdminUsers(filters)

      return {
        success: true,
        data: {
          users: await attachLastActive(users),
          pagination
        }
      }
    } catch (error: any) {
      console.error("Error in GetAdminUsersAction:", error)
      return { success: false, error: error.message || "Failed to fetch users" }
    }
  }
)

/** Every user matching the current filters, for CSV export — same query as GetAdminUsersAction, just unpaginated. */
export const GetAdminUsersExportAction = CreateServerAction(
  true,
  async (filters: Omit<GetAdminUsersFilters, "page" | "limit">) => {
    try {
      await getSuperAdmin()

      const { users } = await GetAdminUsers({
        ...filters,
        page: 1,
        limit: EXPORT_ALL_LIMIT
      })

      return { success: true, data: await attachLastActive(users) }
    } catch (error: any) {
      console.error("Error in GetAdminUsersExportAction:", error)
      return {
        success: false,
        error: error.message || "Failed to export users"
      }
    }
  }
)

// Disables (bans in Clerk, so they can't sign in) or re-enables a user.
// Posts and profile stay visible. Super admins only.
export const SetUserDisabledAction = CreateServerAction(
  true,
  async (userId: string, disabled: boolean) => {
    try {
      const admin = await getSuperAdmin()
      if (userId === admin.unique_id) {
        throw new Error("You can't disable your own account")
      }

      const user = await SelectUserByUniqueId(userId)
      if (!user) throw new Error("User not found")
      if (disabled && (await isSuperAdmin(user))) {
        throw new Error("A super admin can't be disabled")
      }

      // Clerk first, so the DB is only updated when the ban/unban worked
      const clerk = await clerkClient()
      if (disabled) {
        await clerk.users.banUser(user.external_auth_id)
      } else {
        await clerk.users.unbanUser(user.external_auth_id)
      }

      const updatedUser = await SetUserDisabled(userId, disabled)
      return { success: true, data: updatedUser }
    } catch (error: any) {
      console.error("Error in SetUserDisabledAction:", error)
      return {
        success: false,
        error: error.message || "Failed to update user"
      }
    }
  }
)

// Global roles (personas) a super admin can assign from the Users table
export const GetAssignableGlobalRolesAction = CreateServerAction(
  true,
  async () => {
    try {
      await getSuperAdmin()
      const roles = await getAllGlobalRoles()
      return {
        success: true,
        data: roles
          .map((role) => ({ id: role.id, name: role.name }))
          .sort((a, b) => a.name.localeCompare(b.name))
      }
    } catch (error: any) {
      console.error("Error in GetAssignableGlobalRolesAction:", error)
      return {
        success: false,
        error: error.message || "Failed to fetch roles"
      }
    }
  }
)

// Replaces a user's global role (persona) with another one. SYSTEM (super
// admin) and scoped (community/channel/space) roles are kept. Permissions are
// read live from user_roles, so the new role applies everywhere at once; the
// "update-role" event makes the user's open session reload its permissions.
export const ChangeUserGlobalRoleAction = CreateServerAction(
  true,
  async (userId: string, roleId: number) => {
    try {
      await getSuperAdmin()

      const user = await SelectUserByUniqueId(userId)
      if (!user) throw new Error("User not found")

      const role = (await getAllGlobalRoles()).find((r) => r.id === roleId)
      if (!role) throw new Error("Role not found")

      await replaceUserGlobalRole(role.id, userId)

      await pusherServer
        .trigger(`user-${userId}`, "update-role", { roleId: role.id })
        .catch((error) =>
          console.error("Failed to notify user of role change:", error)
        )

      return { success: true, data: { id: role.id, name: role.name } }
    } catch (error: any) {
      console.error("Error in ChangeUserGlobalRoleAction:", error)
      return {
        success: false,
        error: error.message || "Failed to change role"
      }
    }
  }
)

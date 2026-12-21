import { pageMeta } from "@/src/utils/constants"
import { ProfileActivity } from "../components/Dashboard/Connections/types/connections.types"
import {
  InsertNotification,
  SelectChannel,
  SelectCommunity,
  SelectRole,
  SelectSpace,
  SelectUser,
  SelectUserRole
} from "../db/schema"
import moment from "moment-timezone"
import { CommunityDetailData } from "../db/data-access/communities/query"
import pusherClient from "../services/realtime/PusherClient"
import { FindUserByUniqueIdAction } from "../server-actions/User/FindUserByUniqueIdAction"
import { createAbsoluteUrl, getSiteLogoUrl } from "./clientHelper"
import StarterKit from "@tiptap/starter-kit"
import Link from "@tiptap/extension-link"
import { Editor } from "@tiptap/react"
import { createSchemaExtensions } from "../components/common/Tiptap/tiptapSchemaExtensions"

export type RoleWithPermissions = {
  id: number
  name: string
  userCount: number
  isGlobal: boolean
  permissions: number[]
}

export const joinRequestChannel = (
  channelId: string,
  onRequestReceived: (request: ProfileActivity, activity: string) => void,
  channelEvents: string[]
) => {
  const channel = pusherClient.subscribe(channelId)

  channelEvents.forEach((eventName) => {
    channel.bind(eventName, (data: ProfileActivity) => {
      onRequestReceived(data, eventName)
    })
  })

  return {
    unsubscribe: () => {
      channelEvents.forEach((eventName) => channel.unbind(eventName))
      pusherClient.unsubscribe(channelId)
    }
  }
}

export const killConnection = (
  acvtivitySetter: React.Dispatch<React.SetStateAction<ProfileActivity[]>>,
  action: "reject" | "disconnect",
  user_id: string,
  contact_id: string
) => {
  acvtivitySetter((profileActivities: ProfileActivity[]) =>
    profileActivities.map((activity) => {
      if (activity.user_id === user_id && activity.contact_id === contact_id) {
        return action === "disconnect"
          ? {
              ...activity,
              is_accepted: 0
            }
          : { ...activity, is_requested: 0 }
      }
      return activity
    })
  )
}

export const joinNotificationChannel = (
  channelId: string,
  onRequestReceived: (
    notification: InsertNotification,
    activity: string
  ) => void,
  channelEvents: string[]
) => {
  const channel = pusherClient.subscribe(channelId)

  channelEvents.forEach((eventName) => {
    channel.bind(eventName, (data: InsertNotification) => {
      onRequestReceived(data, eventName)
    })
  })

  return {
    unsubscribe: () => {
      channelEvents.forEach((eventName) => channel.unbind(eventName))
      pusherClient.unsubscribe(channelId)
    }
  }
}

export const joinChannelsAndSpacesChannel = (
  channelId: string,
  onUpdate: (
    data: SelectChannel | SelectSpace,
    activity: string
  ) => void | Promise<void>,
  channelEvents: string[]
) => {
  const channel = pusherClient.subscribe(channelId)

  channelEvents.forEach((eventName) => {
    channel.bind(eventName, (data: SelectChannel | SelectSpace) => {
      onUpdate(data, eventName)
    })
  })

  return {
    unsubscribe: () => {
      channelEvents.forEach((eventName) => channel.unbind(eventName))
      pusherClient.unsubscribe(channelId)
    }
  }
}

export const generateUrl = (path: string) => {
  if (typeof window !== "undefined") {
    return `${window.location.origin}${path}`
  }
  return path
}

export const getPagePath = (page: string) => {
  const targetPageMeta = pageMeta.find((meta) => meta.id === page)
  return targetPageMeta ? targetPageMeta.url : ""
}

export const removeEmojis = (string: string) => {
  const regex =
    /(?:[\u2700-\u27bf]|(?:\ud83c[\udde6-\uddff]){2}|[\ud800-\udbff][\udc00-\udfff]|[\u0023-\u0039]\ufe0f?\u20e3|\u3299|\u3297|\u303d|\u3030|\u24c2|\ud83c[\udd70-\udd71]|\ud83c[\udd7e-\udd7f]|\ud83c\udd8e|\ud83c[\udd91-\udd9a]|\ud83c[\udde6-\uddff]|\ud83c[\ude01-\ude02]|\ud83c\ude1a|\ud83c\ude2f|\ud83c[\ude32-\ude3a]|\ud83c[\ude50-\ude51]|\u203c|\u2049|[\u25aa-\u25ab]|\u25b6|\u25c0|[\u25fb-\u25fe]|\u00a9|\u00ae|\u2122|\u2139|\ud83c\udc04|[\u2600-\u26FF]|\u2b05|\u2b06|\u2b07|\u2b1b|\u2b1c|\u2b50|\u2b55|\u231a|\u231b|\u2328|\u23cf|[\u23e9-\u23f3]|[\u23f8-\u23fa]|\ud83c\udccf|\u2934|\u2935|[\u2190-\u21ff])/g
  return string.replace(regex, "")
}

export const isOnlyEmoji = (string: string) => {
  return !removeEmojis(string).length
}

export const formatFileSize = (sizeInBytes: number) => {
  const kb = sizeInBytes / 1024
  const mb = kb / 1024
  if (mb >= 1) {
    return `${mb.toFixed(2)} MB`
  }
  return `${kb.toFixed(2)} KB`
}

export const isEntityCommunity = (
  entity: CommunityDetailData | SelectChannel | SelectSpace | SelectCommunity
): entity is CommunityDetailData | SelectCommunity => {
  return (
    (entity as CommunityDetailData).title !== undefined ||
    (entity as SelectCommunity).slug !== undefined
  )
}

export const isEntityChannel = (
  entity: SelectChannel | SelectSpace | CommunityDetailData | SelectCommunity
): entity is SelectChannel => {
  return (entity as SelectChannel).channel_name !== undefined
}

export const isEntitySpace = (
  entity: SelectChannel | SelectSpace | CommunityDetailData | SelectCommunity
): entity is SelectSpace => {
  return (entity as SelectSpace).space_name !== undefined
}

/** A Mentorship Space is never nested under a Channel/Community —
 * channel_id is always null for it (see createIndependentSpace). Features
 * that only make sense under a Community (e.g. FYP Advisory) should gate on
 * this rather than on space_type, which is public/private visibility. */
export const isMentorshipSpace = (
  space: Pick<SelectSpace, "channel_id">
): boolean => !space.channel_id

export const getInitials = (string: string) => {
  return string
    .split(" ")
    .map((word) => word[0]?.toUpperCase())
    .join("")
}
export function ToUpperCase(string: string) {
  return string.charAt(0).toUpperCase() + string.slice(1)
}

/** Used everywhere a ranking/leaderboard query selects first_name + last_name separately and needs them combined for display. */
export function FormatUserName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim()
}

export const checkUserPersonaCompletion = async (user: SelectUser) => {
  if (await isSuperAdmin(user)) {
    return true
  }
  if (!user.roles || user.roles.length === 0) {
    return false
  }
  const hasGlobalRole = user.roles.find(
    (userRole: SelectUserRole) => userRole.role?.role_type === "GLOBAL"
  )
  return hasGlobalRole
}

export const rolesUserCount = (roles: any) => {
  const rolesWithUserCount = roles.map((role: any) => ({
    ...role,
    user_count: role.users ? role.users.length : 0
  }))

  return rolesWithUserCount
}

type RawPermission = {
  id: number
  namespace: string
  action: string
}

export type GroupedPermission = {
  id: string
  name: string
  permissions: {
    id: number
    key: string
    name: string
  }[]
}

export function groupPermissionsByNamespace(
  permissions: RawPermission[]
): GroupedPermission[] {
  const grouped = new Map<string, GroupedPermission>()

  for (const p of permissions) {
    if (!grouped.has(p.namespace)) {
      grouped.set(p.namespace, {
        id: p.namespace,
        name: capitalize(p.namespace),
        permissions: []
      })
    }

    grouped.get(p.namespace)!.permissions.push({
      id: p.id,
      key: `${p.namespace}.${p.action}`,
      name: formatAction(p.action)
    })
  }

  return Array.from(grouped.values())
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function formatAction(action: string): string {
  return action.split("_").map(capitalize).join(" ")
}

export function transformSingleRoleWithPermissions(
  role: SelectRole
): RoleWithPermissions {
  return {
    id: role.id,
    name: role.name,
    userCount: role.users?.length ?? 0,
    isGlobal: role.role_type === "GLOBAL",
    permissions: role.permissions?.map((p) => p.permission_id) ?? []
  }
}

export function getOptionsFromUserList(users: SelectUser[]) {
  return users.map((user) => {
    return {
      label: `${user.first_name} ${user.last_name}`,
      value: user.unique_id
    }
  })
}

type SerializableUserPerms = {
  global: string[]
  scoped: {
    [entityType: string]: {
      [entityId: string]: string[]
    }
  }
}

export function serializeUserPerms(userPerms: {
  global: Set<string>
  scoped: {
    [entityType: string]: {
      [entityId: string]: Set<string>
    }
  }
}): SerializableUserPerms {
  return {
    global: Array.from(userPerms.global),
    scoped: Object.fromEntries(
      Object.entries(userPerms.scoped).map(([entityType, entityMap]) => [
        entityType,
        Object.fromEntries(
          Object.entries(entityMap).map(([entityId, permSet]) => [
            entityId,
            Array.from(permSet)
          ])
        )
      ])
    )
  }
}

export async function isSuperAdmin(user: SelectUser): Promise<boolean> {
  try {
    if (!user.roles || user.roles.length === 0) {
      return false
    }
    const isSuperAdmin = user.roles.some(
      (userRole: SelectUserRole) =>
        userRole.role?.role_type === "SYSTEM" &&
        userRole.role?.name === "Super_Admin"
    )
    return isSuperAdmin
  } catch (error) {
    console.error("Error checking if user is super admin:", error)
    return false
  }
}

export const formatRelativeTime = (
  dateString: string | null | undefined
): string => {
  return moment
    .utc(dateString || "")
    .local()
    .fromNow()
}

export const getUserRole = (
  user: SelectUser | null | undefined,
  entity_id?: string,
  // globalOnly: skip the SYSTEM branch so a super admin who also has a
  // persona gets the persona (GLOBAL) roles from the last branch
  options?: { globalOnly?: boolean }
) => {
  if (!user) return undefined
  if (user.roles && user.roles.length > 0) {
    if (
      !options?.globalOnly &&
      user.roles.some((ur) => ur.role?.role_type === "SYSTEM")
    ) {
      return user.roles.flatMap((ur) =>
        ur.role && ur.role?.role_type === "SYSTEM" ? ur.role?.name : ""
      )
    } else if (entity_id) {
      return user.roles.flatMap((ur) =>
        ur.role &&
        ur.role.entity_id === entity_id &&
        ur.role.role_type === "SCOPED"
          ? ur.role.name
          : ""
      )
    } else {
      return user.roles.flatMap((ur) =>
        ur.role && ur.role.role_type === "GLOBAL" ? ur.role.name : ""
      )
    }
  }
}

/** True when the user carries `roleName` among the roles getUserRole
 * surfaces for them (GLOBAL personas, or SYSTEM for a super admin). Thin
 * wrapper so role checks read the same way everywhere. */
export const userHasGlobalRole = (
  user: SelectUser | null | undefined,
  roleName: string
): boolean => !!getUserRole(user)?.includes(roleName)

export interface TrustEngineViewer {
  uniqueId: string
  isStudent: boolean
  isSuperAdmin: boolean
  /** Holds mentorship.add_availibility — the app's definition of a
   * mentor/Industry Professional now that the standalone Mentor role is gone. */
  isMentor: boolean
}

export interface TrustEngineProfileOwner {
  uniqueId: string
  isFaculty: boolean
  isMentor: boolean
}

/**
 * Trust Engine visibility rule (SW-602) — the single source of truth, used by
 * the profile card, the /profile/[id]/trust-engine page, and the server
 * actions that load Trust Engine data. A Student viewer may see the Trust
 * Engine on their OWN profile and on other Students' profiles, but NOT on
 * Faculty or Industry-Professional (mentorship-enabled) profiles. Mentors and
 * Admins may see it on every profile.
 */
export function canViewTrustEngine(
  viewer: TrustEngineViewer,
  owner: TrustEngineProfileOwner
): boolean {
  if (viewer.uniqueId === owner.uniqueId) return true
  if (viewer.isSuperAdmin || viewer.isMentor) return true
  if (viewer.isStudent && (owner.isFaculty || owner.isMentor)) return false
  return true
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-")
    .trim()
}

export function joinPresenceChannel(chatId: number) {
  const channel = pusherClient.subscribe(`presence-chat-${chatId}`)

  return channel
}
export async function prepareContactData(
  user: SelectUser,
  contact_id: string,
  event: string
): Promise<{ payload: any; sendingTo: string[] } | undefined> {
  const receivedByUser = await FindUserByUniqueIdAction(contact_id)

  if (!receivedByUser.data) {
    return
  }
  const ctaLinkProcess =
    event == "new_connection" ? `/connections` : `/profile/${contact_id}`
  const linkUrl = createAbsoluteUrl(ctaLinkProcess)
  const logoUrl = getSiteLogoUrl()
  const payload = {
    logoUrl: logoUrl,
    userName:
      `${receivedByUser.data.first_name ?? ""} ${receivedByUser.data.last_name ?? ""}`.trim(),
    requesterName: `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim(),
    ctaLink: linkUrl
  }
  const sendingTo = Array.from(new Set([receivedByUser.data.email]))

  return { payload, sendingTo }
}

export const formatContent = (content: string) => {
  return content
    .replace(
      /<span[^>]*data-type="mention"[^>]*data-id="([^"]*)"[^>]*data-label="([^"]*)"[^>]*>@[^<]*<\/span>/g,
      "@[ $2 ]($1)"
    )
    .replace(/<p[^>]*>/g, "")
    .replace(/<\/p>/g, "\n")
    .replace(/<br\s*\/?>/g, "\n")
    .trim()
}

export const normalizeHTML = (html: string) => {
  const editor = new Editor({
    editable: false,
    content: html,
    extensions: createSchemaExtensions({
      clickableLinks: true
    })
  })

  const normalized = editor.getHTML()
  editor.destroy()

  return normalized
}

export const getCharacterCount = (text: string) => {
  return text.replace(/\s+/g, " ").trim().length
}

export const isValidInviteLink = (link: string) => {
  try {
    const url = new URL(link)

    const hasInvitePath = url.pathname.includes("/invite/")
    const typeParam = url.searchParams.get("type")

    return hasInvitePath && typeParam === "community"
  } catch {
    return false
  }
}

/**
 * Single source of truth for a space's base path. If `channel_slug` is
 * present the space belongs to a channel, otherwise it's a mentorship
 * space — every caller should go through this instead of re-deriving the URL.
 * Anything beyond the base path (page-type query, relative form, trailing
 * segments) is built by the caller on top of this.
 */
export function getSpaceBasePath(
  channel_slug: string | null | undefined,
  space_slug: string
) {
  const encodedSpaceSlug = encodeURIComponent(space_slug)
  return channel_slug
    ? `/channels/${encodeURIComponent(channel_slug)}/spaces/${encodedSpaceSlug}`
    : `/mentorship/spaces/${encodedSpaceSlug}`
}

export function getSpacesListPath(channel_slug?: string | null) {
  return channel_slug
    ? `/channels/${encodeURIComponent(channel_slug)}/spaces`
    : "/mentorship/spaces"
}

export function GetSpaceURL(
  channel_slug: string,
  space_slug: string,
  page?: string
) {
  let path = getSpaceBasePath(channel_slug, space_slug)
  if (page) {
    path += `?page-type=${page}`
  }
  return createAbsoluteUrl(path)
}

"use server"

import * as Minio from "minio"
import { promises as fs } from "fs"
import * as path from "path"
import { randomUUID } from "crypto"
import { AddFile } from "../db/data-access/file/query"
import { GetSpaceById } from "../db/data-access/spaces/query"
import { createAbsoluteUrl, buildUserPerms } from "./clientHelper"
import { getEmailTemplateByName } from "../db/data-access/emails/query"
import { getUserPermissionRows } from "../db/data-access/roles/query"
import { PermissionChecker } from "../lib/PermissionCheker"
import Handlebars from "handlebars"
import { MailService } from "../services/mail/sendMail"
import { SelectUser } from "../db/schema"
import { SelectUserByUniqueId } from "../db/data-access/user/query"
import { AuthUserAction } from "../server-actions/User/AuthUserAction"
import { canViewTrustEngine, isSuperAdmin, userHasGlobalRole } from "./helpers"

// Given a list of user ids, returns only those who hold the given
// permission — either granted globally, or via a role scoped to the
// passed entity (e.g. a space).
export const filterUserIdsByPermission = async (
  userIds: string[],
  namespace: string,
  action: string,
  scope?: { entityType: string; entityId: string }
): Promise<string[]> => {
  const permissionKey = `${namespace}.${action}`
  const allowedIds: string[] = []

  for (const userId of userIds) {
    const userPerms = buildUserPerms(await getUserPermissionRows(userId))

    const hasGlobal = new PermissionChecker("global", userPerms).canAccess(
      permissionKey
    )
    const hasScoped = scope
      ? new PermissionChecker(
          "scoped",
          userPerms,
          false,
          scope.entityType,
          scope.entityId
        ).canAccess(permissionKey)
      : false

    if (hasGlobal || hasScoped) allowedIds.push(userId)
  }

  return allowedIds
}

// Does this user hold the mentorship.add_availibility permission — i.e. count
// as a mentor / Industry Professional for the Trust Engine rule.
const hasMentorshipPermission = async (userId: string): Promise<boolean> => {
  const userPerms = buildUserPerms(await getUserPermissionRows(userId))
  return new PermissionChecker("global", userPerms).canAccess(
    "mentorship.add_availibility"
  )
}

// Server-side evaluation of canViewTrustEngine (SW-602): resolves the role +
// mentorship-permission inputs the pure rule needs, so the page and the data
// server actions enforce the exact same restriction as the profile card.
export const resolveCanViewTrustEngine = async (
  viewer: SelectUser,
  owner: SelectUser
): Promise<boolean> => {
  if (viewer.unique_id === owner.unique_id) return true
  const [viewerIsMentor, ownerIsMentor] = await Promise.all([
    hasMentorshipPermission(viewer.unique_id),
    hasMentorshipPermission(owner.unique_id)
  ])
  return canViewTrustEngine(
    {
      uniqueId: viewer.unique_id,
      isStudent: userHasGlobalRole(viewer, "Student"),
      isSuperAdmin: await isSuperAdmin(viewer),
      isMentor: viewerIsMentor
    },
    {
      uniqueId: owner.unique_id,
      isFaculty: userHasGlobalRole(owner, "Faculty"),
      isMentor: ownerIsMentor
    }
  )
}

/** Convenience guard for server actions that only know the owner's user id:
 * resolves the authenticated viewer and the owner, then applies the Trust
 * Engine rule. Returns false for an unknown owner. */
export const canAuthUserViewTrustEngineFor = async (
  ownerUserId: string
): Promise<boolean> => {
  const viewer = await AuthUserAction()
  if (viewer.unique_id === ownerUserId) return true
  const owner = await SelectUserByUniqueId(ownerUserId)
  if (!owner) return false
  return resolveCanViewTrustEngine(viewer, owner as SelectUser)
}

async function sendEmailToRecipient({
  to,
  subject,
  body
}: {
  to: string
  subject: string
  body: string
}) {
  const mailer = new MailService()
  await mailer.sendEmail({
    to,
    from: process.env.EMAIL_FROM_ADDRESS!,
    subject,
    body
  })
}

export async function sendEmailFromTemplate({
  templateName,
  payload,
  sendingTo
}: {
  templateName: string
  payload: any
  sendingTo: string[]
}) {
  const template = await getEmailTemplateByName(templateName)
  if (!template) throw new Error(`Template not found: ${templateName}`)

  const compiledBody = Handlebars.compile(template.body)
  const renderedBody = compiledBody(payload)

  const compiledSubject = Handlebars.compile(template.subject)
  const renderedSubject = compiledSubject(payload)

  for (const to of sendingTo) {
    await sendEmailToRecipient({
      to,
      subject: renderedSubject,
      body: renderedBody
    })
  }
}

export const uploadFileToBucket = async (
  fileName: string,
  fileBase64: string,
  bucket: string,
  folderPath: string,
  tempFolderPath = "/tmp"
) => {
  if (!process.env.S3_ENDPOINT) {
    throw new Error("S3_ENDPOINT not set")
  }
  try {
    const s3Client = new Minio.Client({
      endPoint: process.env.S3_ENDPOINT,
      accessKey: process.env.S3_ACCESS_KEY,
      secretKey: process.env.S3_SECRET_KEY
    })
    // Create temporary file with unique name
    const bucketFileName = `${randomUUID()}-${fileName}`
    const tempFilePath = path.join(tempFolderPath, bucketFileName)
    const filePath = path.join(folderPath, bucketFileName)
    // Convert base64 to Buffer
    const fileBuffer = Buffer.from(fileBase64.split(",")[1], "base64")
    // Write buffer to temporary file
    await fs.writeFile(tempFilePath, fileBuffer)
    // Check/create bucket
    const exists = await s3Client.bucketExists(bucket)
    if (!exists) {
      await s3Client.makeBucket(bucket, process.env.S3_REGION)
    }
    // Upload file
    await s3Client.fPutObject(bucket, filePath, tempFilePath)
    const signedUrl = await s3Client.presignedGetObject(bucket, filePath)
    const delTempFile = () => {
      fs.unlink(tempFilePath)
    }
    return { url: signedUrl, delTempFile }
  } catch (error: any) {
    throw new Error(error)
  }
}

export const addFileToDb = async (
  fileName: string,
  fileBase64: string,
  bucket: string,
  fileSize: number,
  fileType: string,
  folderPath: string,
  tempFolderPath = "/tmp"
) => {
  let delFile = () => {}
  try {
    const { url: signedUrl, delTempFile } = await uploadFileToBucket(
      fileName,
      fileBase64,
      bucket,
      folderPath,
      tempFolderPath
    )
    delFile = delTempFile
    const fileData = await AddFile({
      file_name: fileName,
      file_size: fileSize,
      file_type: fileType,
      file_path: signedUrl
    })
    return { ...fileData }
  } catch (error: any) {
    throw new Error(error)
  } finally {
    delFile()
  }
}

export const getPostUrl = async (postId: string, spaceId?: string) => {
  const space = spaceId ? await GetSpaceById(spaceId) : null
  let communityId = null
  let proof_url = createAbsoluteUrl(`/posts/${postId}`)
  if (space) {
    communityId = space?.channel?.community_id
    proof_url = createAbsoluteUrl(
      `/channels/${space?.channel?.channel_slug}/spaces/${space?.space_slug}?page-type=posts&post-id=${postId}`
    )
  }
  return { proof_url, communityId }
}

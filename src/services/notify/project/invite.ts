"use server"

import { AuthUserAction } from "@/src/server-actions/User/AuthUserAction"
import { AddToQueue } from "../../queue/addToQueue"
import { SelectInvitation } from "@/src/db/schema"
import { getSiteLogoUrl } from "@/src/utils/clientHelper"
import { GetSpaceById } from "@/src/db/data-access/spaces/query"
import { GetChannelById } from "@/src/db/data-access/channels/query"
import { GetCommunityById } from "@/src/db/data-access/communities/query"

type invitePayLoad = SelectInvitation & {
  role_offer: string
  inviteUrl: string
}

// Display name of the space/channel/community the user is invited to
const getInvitedEntityName = async (type: string, id: string) => {
  const name =
    type === "space"
      ? (await GetSpaceById(id))?.space_name
      : type === "channel"
        ? (await GetChannelById(id))?.channel_name
        : (await GetCommunityById(id))?.title

  return name || `a ${type}`
}

export async function createInviteEmailNotification(
  event: string,
  invite: invitePayLoad
) {
  const authUser = await AuthUserAction()
  const inviterName = authUser
    ? `${authUser.first_name} ${authUser.last_name}`
    : "Someone"

  const payload = {
    logoUrl: getSiteLogoUrl(),
    subject: `You've Been Invited to join ${invite.entity_type}!`,
    inviterName: inviterName,
    entityName: await getInvitedEntityName(
      invite.entity_type,
      invite.entity_id
    ),
    roleOffer: invite.role_offer,
    ctaLink: invite.inviteUrl
  }

  const sendingTo = invite.invite_email as string[]

  await AddToQueue({
    sendingTo: sendingTo,
    event: event,
    payload: payload,
    withData: true
  })
}

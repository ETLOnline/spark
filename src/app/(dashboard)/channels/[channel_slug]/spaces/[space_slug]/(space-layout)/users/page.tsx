import React, { Suspense } from "react"
import {
  GetSpaceBySlugAction,
  GetSpaceUsersAction
} from "@/src/server-actions/Space/Space"
import NotFound from "@/src/components/Dashboard/NotFound/NotFound"
import ChannelUserList from "@/src/components/UserListAndInvite/UserList"
import { AuthUserAction } from "@/src/server-actions/User/AuthUserAction"
import { isSuperAdmin } from "@/src/utils/helpers"
import UnauthorizedAccessScreen from "@/src/components/common/UnauthorizedAccessScreen"
import { getRoleByEntityTypeAndIdAction } from "@/src/server-actions/UserRoles/UserRole"
import { GetLatestAdvisorRequestForSpaceAction } from "@/src/server-actions/AdvisorRequest/AdvisorRequest"
import { AdvisorRequestStatus } from "@/src/types/AdvisorRequest/AdvisorRequest"

interface Props {
  params: Promise<{
    channel_slug: string
    space_slug: string
  }>
}

async function SpaceUsersPage({ params }: Props) {
  const { space_slug, channel_slug } = await params

  const decodedChannelSlug = decodeURIComponent(channel_slug)
  const decodedSpaceSlug = decodeURIComponent(space_slug)

  const currentSpace = await GetSpaceBySlugAction(
    decodedSpaceSlug,
    decodedChannelSlug
  )
  if (!currentSpace.success || !currentSpace.data) {
    return <NotFound />
  }

  const authUser = await AuthUserAction()
  const spaceUsers = (await GetSpaceUsersAction(currentSpace.data.id)).data
  const scopedRoles = (
    await getRoleByEntityTypeAndIdAction("SPACE", currentSpace.data.id)
  ).data

  // The assigned advisor is whoever accepted the space's latest advisory
  // request. Shown as a separate tag; it never changes the user's scope role.
  const advisorRequest = currentSpace.data.is_FYP_enable
    ? (await GetLatestAdvisorRequestForSpaceAction(currentSpace.data.id)).data
    : null
  const advisorId =
    advisorRequest?.status === AdvisorRequestStatus.ACCEPTED
      ? advisorRequest.accepted_by
      : null

  const userSpaceRoles = authUser.roles.filter(
    (ur) =>
      ur?.role?.entity_type === "SPACE" &&
      ur?.role?.entity_id === currentSpace?.data?.id
  )

  if (authUser) {
    const hasRole = userSpaceRoles && userSpaceRoles.length > 0 ? true : false
    const superAdmin = isSuperAdmin(authUser)
    if (!hasRole && !superAdmin) {
      return <UnauthorizedAccessScreen />
    }
  }
  return (
    <Suspense>
      <ChannelUserList
        entityType="space"
        entity={currentSpace.data}
        userList={spaceUsers || []}
        scopedRoles={scopedRoles || []}
        advisorId={advisorId}
      />
    </Suspense>
  )
}

export default SpaceUsersPage

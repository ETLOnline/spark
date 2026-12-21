import NotFound from "@/src/components/Dashboard/NotFound/NotFound"
import TrustEngineScreen from "@/src/components/Dashboard/profile/trust-engine/TrustEngineScreen"
import { FindUserByUniqueIdAction } from "@/src/server-actions/User/FindUserByUniqueIdAction"
import { AuthUserAction } from "@/src/server-actions/User/AuthUserAction"
import { resolveCanViewTrustEngine } from "@/src/utils/serverHelpers"
import { SelectUser } from "@/src/db/schema"
import { redirect } from "next/navigation"
import React from "react"

interface Props {
  params: Promise<{ id: string }>
}

const TrustEngineDashboard = async ({ params }: Props) => {
  const { id } = await params
  const userRes = await FindUserByUniqueIdAction(id)

  if (!userRes.success || !userRes.data) {
    return <NotFound />
  }

  // SW-602: don't let a student open a Faculty/Industry-Professional's Trust
  // Engine by typing the URL directly — the card being hidden isn't enough.
  const viewer = await AuthUserAction()
  const canView = await resolveCanViewTrustEngine(
    viewer,
    userRes.data as SelectUser
  )
  if (!canView) {
    redirect(`/profile/${id}`)
  }

  const userName = userRes.data.first_name ?? ""

  return (
    <div>
      <TrustEngineScreen userId={id} userName={userName} />
    </div>
  )
}

export default TrustEngineDashboard

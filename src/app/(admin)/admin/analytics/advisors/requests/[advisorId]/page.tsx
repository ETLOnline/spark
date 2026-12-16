import { Suspense } from "react"
import AdvisorRequestsView from "../../../../../components/analytics/advisors/AdvisorRequestsView"
import { SnapshotLoading } from "../../../../../components/analytics/AnalyticsPage"

export default async function AdvisorRequestsPage({
  params
}: {
  params: Promise<{ advisorId: string }>
}) {
  const { advisorId } = await params
  return (
    <Suspense fallback={<SnapshotLoading />}>
      <AdvisorRequestsView advisorId={advisorId} />
    </Suspense>
  )
}

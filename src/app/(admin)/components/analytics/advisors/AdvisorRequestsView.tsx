"use client"

import { ComponentProps, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Card } from "@/src/components/ui/card"
import { Badge } from "@/src/components/ui/badge"
import { Button } from "@/src/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/src/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/src/components/ui/table"
import { DrillDownHeader } from "./DrillDownHeader"
import { TableFooter } from "./TableFooter"
import { TableStatusRow } from "./TableStatusRow"
import { useServerAction } from "@/src/hooks/useServerAction"
import { formatDate } from "../format"
import {
  ADVISOR_PAGE_SIZE,
  ADVISOR_REQUEST_COLUMNS,
  ADVISOR_REQUEST_STATUS_META,
  DRILLDOWN_LINK_CLASS,
  DRILLDOWN_PAGE_CLASS,
  emptyPage
} from "./constants"
import {
  ADVISOR_REQUEST_STATUSES,
  AdminAdvisorRequestRow
} from "@/src/types/Advisors/AdminAdvisors"
import {
  GetAdminAdvisorRequestDetailsAction,
  GetAdminAdvisorRequestsAction
} from "@/src/server-actions/Advisors/AdminAdvisors"
import { RequestDetailsDialog } from "@/src/components/Dashboard/profile/RequestDetailsDialog"
import { useToast } from "@/src/hooks/use-toast"
import { isAdvisorRequestStatus } from "@/src/utils/adminAdvisors"

const ALL = "all"

type DialogRequest = ComponentProps<typeof RequestDetailsDialog>["request"]

/** Read-only list of the advisory requests routed to one advisor, filterable by status. */
export default function AdvisorRequestsView({
  advisorId
}: {
  advisorId: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const statusParam = searchParams.get("status")
  const status = isAdvisorRequestStatus(statusParam) ? statusParam : null
  const page = Math.max(1, Number(searchParams.get("page")) || 1)

  const [isFetching, result, fetchError, getRequests] = useServerAction(
    GetAdminAdvisorRequestsAction
  )
  const [, , , getRequestDetails] = useServerAction(
    GetAdminAdvisorRequestDetailsAction
  )
  const { toast } = useToast()
  const [openingId, setOpeningId] = useState<string | null>(null)
  const [selectedRequest, setSelectedRequest] = useState<DialogRequest>(null)

  // Same details dialog the advisor sees, read-only (accept/reject disabled),
  // with the status shown from this advisor's point of view.
  const openDetails = async (row: AdminAdvisorRequestRow) => {
    setOpeningId(row.id)
    try {
      const res = await getRequestDetails({ requestId: row.id, advisorId })
      if (res?.success) {
        setSelectedRequest({
          ...res.data,
          viewerStatus: row.status
        } as DialogRequest)
      } else {
        toast({
          variant: "destructive",
          title: "Could not load request",
          description: res?.error ?? "Something went wrong."
        })
      }
    } finally {
      setOpeningId(null)
    }
  }

  // Always read live: refetch whenever the advisor, filter or page changes.
  useEffect(() => {
    getRequests({ advisorId, status, page, limit: ADVISOR_PAGE_SIZE })
  }, [advisorId, status, page])

  const setStatus = (next: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (isAdvisorRequestStatus(next)) params.set("status", next)
    else params.delete("status")
    params.delete("page")
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname)
  }

  // `result` is null until the first response arrives.
  const loading = isFetching || (!result && !fetchError)
  const error =
    fetchError?.message ?? (result && !result.success ? result.error : null)
  const data = result?.success ? result.data : null
  const { rows, pagination } = data ?? emptyPage<AdminAdvisorRequestRow>(page)
  const counts = data?.counts
  const advisorName = data?.advisorName

  return (
    <div className={DRILLDOWN_PAGE_CLASS}>
      <DrillDownHeader
        title={
          advisorName
            ? `Advisory requests: ${advisorName}${counts ? ` (${counts.total.toLocaleString()})` : ""}`
            : "Advisory requests"
        }
        description="Every request routed to this advisor across all communities, channels and spaces. Read-only."
      />

      <Tabs value={status ?? ALL} onValueChange={setStatus}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value={ALL}>
            All{counts ? ` (${counts.total})` : ""}
          </TabsTrigger>
          {ADVISOR_REQUEST_STATUSES.map((s) => (
            <TabsTrigger key={s} value={s}>
              {ADVISOR_REQUEST_STATUS_META[s].label}
              {counts ? ` (${counts[s]})` : ""}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Card className="min-w-0 overflow-hidden">
        <Table className="min-w-[72rem]">
          <TableHeader>
            <TableRow className="text-xs bg-muted/40 hover:bg-muted/40">
              {ADVISOR_REQUEST_COLUMNS.map((c, i) => (
                <TableHead
                  key={c}
                  className={`h-auto px-4 py-3 whitespace-nowrap${
                    i === ADVISOR_REQUEST_COLUMNS.length - 1
                      ? " text-right"
                      : ""
                  }`}
                >
                  {c}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableStatusRow
              colSpan={ADVISOR_REQUEST_COLUMNS.length}
              loading={loading}
              error={error}
              isEmpty={rows.length === 0}
              emptyText={
                status
                  ? `No ${ADVISOR_REQUEST_STATUS_META[status].label.toLowerCase()} requests`
                  : "No advisory requests found"
              }
            />
            {!loading &&
              rows.map((r) => (
                <TableRow key={r.id} className="hover:bg-muted/30">
                  <TableCell className="px-4 py-3 whitespace-nowrap font-medium">
                    {r.studentName}
                  </TableCell>
                  <TableCell className="px-4 py-3">{r.projectTitle}</TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">
                    {r.domain ?? "—"}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <Badge
                      variant="secondary"
                      className={`font-normal border-transparent ${ADVISOR_REQUEST_STATUS_META[r.status].badgeClass}`}
                    >
                      {ADVISOR_REQUEST_STATUS_META[r.status].label}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3 whitespace-nowrap tabular-nums">
                    {formatDate(r.submittedAt) ?? "—"}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">
                    {r.communityName ?? "—"}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">
                    {r.channelName ?? "—"}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    {r.spaceName && r.spaceHref ? (
                      <Link href={r.spaceHref} className={DRILLDOWN_LINK_CLASS}>
                        {r.spaceName}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">
                        {r.spaceName ?? "—"}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      className="whitespace-nowrap"
                      disabled={openingId === r.id}
                      onClick={() => openDetails(r)}
                    >
                      {openingId === r.id ? "Loading..." : "View details"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
        {!loading && !error && <TableFooter pagination={pagination} />}
      </Card>

      <RequestDetailsDialog
        request={selectedRequest}
        canAccept={false}
        canReject={false}
        onOpenChange={(open) => {
          if (!open) setSelectedRequest(null)
        }}
      />
    </div>
  )
}

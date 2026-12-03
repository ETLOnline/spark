"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Download } from "lucide-react"
import { Card } from "@/src/components/ui/card"
import { Button } from "@/src/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/src/components/ui/table"
import { DrillDownHeader } from "./DrillDownHeader"
import { UrlSearchInput } from "./UrlSearchInput"
import { TableFooter } from "./TableFooter"
import { TableStatusRow } from "./TableStatusRow"
import { useServerAction } from "@/src/hooks/useServerAction"
import { formatDate } from "../format"
import {
  ADVISOR_PAGE_SIZE,
  ADVISOR_ROUTES,
  COMPLETED_PROJECT_COLUMNS,
  DRILLDOWN_LINK_CLASS,
  DRILLDOWN_PAGE_CLASS,
  emptyPage
} from "./constants"
import { AdminCompletedProjectRow } from "@/src/types/Advisors/AdminAdvisors"
import {
  GetAdminCompletedProjectsAction,
  GetAdminCompletedProjectsExportAction
} from "@/src/server-actions/Advisors/AdminAdvisors"
import { downloadCsv } from "../csv"

export default function CompletedProjectsView() {
  const searchParams = useSearchParams()
  const search = searchParams.get("search") ?? ""
  const page = Math.max(1, Number(searchParams.get("page")) || 1)

  const [isFetching, result, fetchError, getProjects] = useServerAction(
    GetAdminCompletedProjectsAction
  )
  const [isExporting, , , getProjectsForExport] = useServerAction(
    GetAdminCompletedProjectsExportAction
  )

  useEffect(() => {
    getProjects({ search, page, limit: ADVISOR_PAGE_SIZE })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, page])

  const exportCsv = async () => {
    const res = await getProjectsForExport({ search })
    if (!res?.success || !res.data) return
    downloadCsv(
      `completed-projects-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Project title",
        "Advisor",
        "Students",
        "Community / Channel / Space",
        "Completion date"
      ],
      res.data.map((p) => [
        p.title,
        p.advisorName ?? "",
        p.students.join("; "),
        [p.communityName, p.channelName, p.spaceName]
          .filter(Boolean)
          .join(" / "),
        formatDate(p.completedAt) ?? ""
      ])
    )
  }

  // `result` is null until the first response arrives.
  const loading = isFetching || (!result && !fetchError)
  const error =
    fetchError?.message ?? (result && !result.success ? result.error : null)
  const { rows, pagination } = result?.success
    ? result.data
    : emptyPage<AdminCompletedProjectRow>(page)

  return (
    <div className={DRILLDOWN_PAGE_CLASS}>
      <DrillDownHeader
        title={
          loading
            ? "Projects Completed"
            : `Projects Completed (${pagination.total.toLocaleString()})`
        }
        description="Projects whose last milestone is done and verified, with or without closure feedback."
      />

      <div className="flex items-center gap-2">
        <UrlSearchInput
          label="Search projects"
          placeholder="Search project title or advisor"
        />
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={exportCsv}
          disabled={isExporting || pagination.total === 0}
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </Button>
      </div>

      <Card className="min-w-0 overflow-hidden">
        <Table className="min-w-[60rem]">
          <TableHeader>
            <TableRow className="text-xs bg-muted/40 hover:bg-muted/40">
              {COMPLETED_PROJECT_COLUMNS.map((c) => (
                <TableHead
                  key={c}
                  className="h-auto px-4 py-3 whitespace-nowrap"
                >
                  {c}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableStatusRow
              colSpan={COMPLETED_PROJECT_COLUMNS.length}
              loading={loading}
              error={error}
              isEmpty={rows.length === 0}
              emptyText="No completed projects found"
            />
            {!loading &&
              rows.map((p) => (
                <TableRow key={p.spaceId} className="hover:bg-muted/30">
                  <TableCell className="px-4 py-3">
                    <Link
                      href={ADVISOR_ROUTES.project(p.spaceId)}
                      className={DRILLDOWN_LINK_CLASS}
                    >
                      {p.title}
                    </Link>
                  </TableCell>
                  <TableCell className="px-4 py-3 whitespace-nowrap">
                    {p.advisorName ?? (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">
                    {p.students.join(", ") || "—"}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                    {[p.communityName, p.channelName, p.spaceName]
                      .filter(Boolean)
                      .join(" / ")}
                  </TableCell>
                  <TableCell className="px-4 py-3 whitespace-nowrap tabular-nums">
                    {formatDate(p.completedAt) ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
        {!loading && !error && <TableFooter pagination={pagination} />}
      </Card>
    </div>
  )
}

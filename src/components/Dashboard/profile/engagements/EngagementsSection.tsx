"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, CalendarDays } from "lucide-react"
import { cn } from "@/src/lib/utils"
import { deriveEngagementStatus, Engagement } from "./types"
import { StatusPill } from "./StatusPill"
import { useServerAction } from "@/src/hooks/useServerAction"
import { GetEngagementsAction } from "@/src/server-actions/Mentor/MentorActions"
import moment from "moment"

// ── Single row ────────────────────────────────────────────────────────────────

function EngagementRow({ e }: { e: Engagement }) {
  const dateLabel = `${e.counterpart.name} · ${moment(e.sessionDate).format("ddd MMM D")} · ${e.sessionType}`
  return (
    <div
      className={cn(
        "flex items-center gap-3 px-4 py-3 border-b border-foreground/5 last:border-b-0",
        e.status === "overdue" && "bg-red-500/[0.03]"
      )}
    >
      <div
        className={cn(
          "h-8 w-8 rounded-full shrink-0 flex items-center justify-center text-xs font-semibold",
          e.status === "overdue"
            ? "bg-red-100 text-red-700"
            : e.status === "upcoming"
              ? "bg-blue-100 text-blue-700"
              : e.status === "open"
                ? "bg-amber-100 text-amber-700"
                : "bg-emerald-100 text-emerald-700"
        )}
      >
        {e.counterpart.initials}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium line-clamp-2 break-words">
          {e.topic}
        </p>
        <p className="text-xs text-muted-foreground truncate">{dateLabel}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <StatusPill status={e.status} />
      </div>
    </div>
  )
}

// ── Section ───────────────────────────────────────────────────────────────────

// Sort order for the active-only view: overdue first, then in-progress, then
// upcoming. Completed/cancelled are filtered out before this runs.
const ACTIVE_STATUS_ORDER: Record<string, number> = {
  overdue: 0,
  open: 1,
  upcoming: 2
}

// Rows shown in the active-only (student) view. 3 leaves room to show both
// overdue and at least one upcoming together.
const ACTIVE_DISPLAY_LIMIT = 3

interface EngagementsSectionProps {
  /**
   * When true (student profile), only overdue + in-progress + upcoming
   * engagements are shown — completed/cancelled are excluded — ordered
   * overdue first, then upcoming by soonest date. When false, the full list
   * is shown in the server action's default order (unchanged for other roles).
   */
  activeOnly?: boolean
}

export function EngagementsSection({
  activeOnly = false
}: EngagementsSectionProps) {
  const [engagements, setEngagements] = useState<Engagement[]>([])
  const [total, setTotal] = useState(0)
  const [loading, , , fetchEngagements] = useServerAction(GetEngagementsAction)

  useEffect(() => {
    const load = async () => {
      const res = await fetchEngagements()
      if (res?.success && res.data) {
        const data = res.data.map((e) => ({
          ...e,
          status: deriveEngagementStatus(e)
        }))

        if (!activeOnly) {
          setTotal(data.length)
          setEngagements(data.slice(0, 2))
          return
        }

        const visible = data
          .filter((e) => e.status !== "completed")
          .sort((a, b) => {
            const byStatus =
              ACTIVE_STATUS_ORDER[a.status] - ACTIVE_STATUS_ORDER[b.status]
            if (byStatus !== 0) return byStatus
            // Upcoming: soonest first. Overdue/in-progress: most recent first.
            return a.status === "upcoming"
              ? a.sessionDate.localeCompare(b.sessionDate)
              : b.sessionDate.localeCompare(a.sessionDate)
          })

        setTotal(visible.length)

        // Overdue sorts first, so an overdue-heavy list would push every
        // upcoming session out of a plain top-N slice. Guarantee at least one
        // upcoming is shown when both kinds exist (e.g. 2 overdue + 1 upcoming).
        let shown = visible.slice(0, ACTIVE_DISPLAY_LIMIT)
        const firstUpcoming = visible.find((e) => e.status === "upcoming")
        if (firstUpcoming && !shown.includes(firstUpcoming)) {
          shown = [...shown.slice(0, ACTIVE_DISPLAY_LIMIT - 1), firstUpcoming]
        }
        setEngagements(shown)
      }
    }
    load()
  }, [activeOnly])

  if (loading) {
    return (
      <div className="rounded-xl border border-foreground/8 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-foreground/5">
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          <div className="h-4 w-32 bg-muted animate-pulse rounded" />
        </div>
        {[0, 1].map((i) => (
          <div
            key={i}
            className="flex items-center gap-3 px-4 py-3 border-b border-foreground/5"
          >
            <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3.5 w-40 bg-muted animate-pulse rounded" />
              <div className="h-3 w-24 bg-muted animate-pulse rounded" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (!loading && engagements.length === 0) return null

  return (
    <div className="rounded-xl border border-foreground/8 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-foreground/5">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold">My Engagements</h3>
          <span className="text-xs text-muted-foreground bg-foreground/5 rounded-full px-2 py-0.5">
            {total} total
          </span>
        </div>
      </div>

      {engagements.map((e) => (
        <EngagementRow key={e.id} e={e} />
      ))}

      <Link
        href="/profile/engagements"
        className="flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-foreground/[0.02] transition-colors border-t border-foreground/5"
      >
        View All Engagements
        <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  )
}

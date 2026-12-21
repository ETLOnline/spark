"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useDebouncedCallback } from "use-debounce"
import { ExternalLink, Search } from "lucide-react"
import moment from "moment-timezone"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/src/components/ui/dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/src/components/ui/avatar"
import { Badge } from "@/src/components/ui/badge"
import { Input } from "@/src/components/ui/input"
import { Skeleton } from "@/src/components/ui/skeleton"
import PaginationComponent from "@/src/components/common/Pagination"
import type { PaginationType } from "@/src/components/common/types/pagination.type"
import { useServerAction } from "@/src/hooks/useServerAction"
import { GetEngagedMenteesListAction } from "@/src/server-actions/Mentor/MentorActions"
import type { EngagedMenteeItem } from "@/src/types/Mentorship/Mentorship"
import { ENGAGED_MENTEES_PAGE_LIMIT } from "@/src/utils/constants"
import { getInitials } from "../format"

interface EngagedMenteesModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function MenteeRow({ mentee }: { mentee: EngagedMenteeItem }) {
  const education = [mentee.degree, mentee.institute]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm">
      <Avatar className="h-9 w-9 flex-shrink-0">
        {mentee.avatarUrl && (
          <AvatarImage src={mentee.avatarUrl} alt={mentee.name} />
        )}
        <AvatarFallback className="text-[11px] font-bold">
          {getInitials(mentee.name)}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1">
        <Link
          href={`/profile/${mentee.id}`}
          target="_blank"
          className="inline-flex max-w-full items-center gap-1 font-medium hover:text-primary hover:underline"
        >
          <span className="truncate">{mentee.name}</span>
          <ExternalLink className="h-3 w-3 flex-shrink-0" />
        </Link>
        <p className="text-xs text-muted-foreground truncate">{mentee.email}</p>
        {education && (
          <p className="text-xs text-muted-foreground truncate">{education}</p>
        )}
      </div>

      <div className="flex flex-shrink-0 flex-col items-end gap-0.5 text-xs text-muted-foreground">
        <span>
          <span className="font-semibold text-foreground tabular-nums">
            {mentee.completedSessions}
          </span>{" "}
          session{mentee.completedSessions === 1 ? "" : "s"} ·{" "}
          <span className="tabular-nums">{mentee.mentorsCount}</span> mentor
          {mentee.mentorsCount === 1 ? "" : "s"}
        </span>
        {mentee.lastSessionDate && (
          <span>
            Last: {moment(mentee.lastSessionDate).format("MMM D, YYYY")}
          </span>
        )}
      </div>
    </div>
  )
}

export function EngagedMenteesModal({
  open,
  onOpenChange
}: EngagedMenteesModalProps) {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [searchTerm, setSearchTerm] = useState("")
  const [data, setData] = useState<{
    mentees: EngagedMenteeItem[]
    pagination: PaginationType
  }>({
    mentees: [],
    pagination: {
      total: 0,
      page: 1,
      limit: ENGAGED_MENTEES_PAGE_LIMIT,
      totalPages: 0
    }
  })
  const [loading, , , fetchMentees] = useServerAction(
    GetEngagedMenteesListAction
  )

  useEffect(() => {
    if (!open) return
    const load = async () => {
      const result = await fetchMentees(
        searchTerm || undefined,
        page,
        ENGAGED_MENTEES_PAGE_LIMIT
      )
      if (!result?.success || !result.data) return
      setData(result.data)
    }
    load()
  }, [open, page, searchTerm])

  const debouncedSetSearch = useDebouncedCallback((value: string) => {
    setSearchTerm(value.trim())
    setPage(1)
  }, 400)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) {
          setPage(1)
          setSearchInput("")
          setSearchTerm("")
        }
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Engaged mentees
            {data.pagination.total > 0 && (
              <Badge variant="secondary">{data.pagination.total}</Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            Students with at least one completed mentorship session — each
            counted once, most sessions first.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name or email"
            className="pl-8"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value)
              debouncedSetSearch(e.target.value)
            }}
          />
        </div>

        <div className="flex flex-col gap-2 max-h-[22rem] overflow-y-auto">
          {loading &&
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-lg" />
            ))}

          {!loading && data.mentees.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">
              No mentees found.
            </p>
          )}

          {!loading &&
            data.mentees.map((mentee) => (
              <MenteeRow key={mentee.id} mentee={mentee} />
            ))}
        </div>

        {!loading && data.pagination.totalPages > 1 && (
          <div className="overflow-x-auto">
            <PaginationComponent
              pagination={data.pagination}
              onPageChange={setPage}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

"use client"

import { Badge } from "@/src/components/ui/badge"
import { Button } from "@/src/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@/src/components/ui/tooltip"
import { Star } from "lucide-react"
import type {
  SessionMenteeInfo,
  SessionPartyInfo
} from "@/src/types/Mentorship/Mentorship"

/**
 * Sessions table Mentee cell: the first mentee's name and email, plus — for a
 * group session — a "+N" badge whose tooltip lists the other mentees (same
 * pattern as AdminNames / DomainChips).
 */
export function SessionMenteeCell({
  mentee,
  mentees
}: {
  mentee: SessionPartyInfo
  mentees: SessionPartyInfo[]
}) {
  const others = mentees.filter((m) => m.id !== mentee.id)

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <span className="font-medium">{mentee.name}</span>
        {others.length > 0 && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`${others.length} more mentees: ${others
                    .map((m) => m.name)
                    .join(", ")}`}
                  className="h-auto p-0 rounded-full hover:bg-transparent focus-visible:ring-2"
                >
                  <Badge
                    variant="outline"
                    className="border-transparent bg-muted text-muted-foreground font-medium px-1.5 cursor-default"
                  >
                    +{others.length}
                  </Badge>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="max-w-72">
                <ul className="text-xs space-y-1">
                  {others.map((m) => (
                    <li key={m.id}>
                      <span className="font-semibold">{m.name}</span>
                      <span className="block opacity-80">{m.email}</span>
                    </li>
                  ))}
                </ul>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      <div className="text-xs text-muted-foreground">{mentee.email}</div>
    </div>
  )
}

/**
 * Sessions table mentee rating: the average of the mentees' ratings. For a
 * group session a tooltip says it's an average (individual ratings are on
 * View details).
 */
export function MenteeRatingCell({
  average,
  mentees
}: {
  average: number | null
  mentees: SessionMenteeInfo[]
}) {
  const value =
    average === null ? (
      <span className="text-muted-foreground">—</span>
    ) : (
      <span className="inline-flex items-center gap-0.5">
        {average}
        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
      </span>
    )

  if (mentees.length <= 1) return value

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            aria-label={`Average rating of all ${mentees.length} mentees`}
            className="h-auto p-0 text-xs font-normal text-foreground hover:bg-transparent hover:text-foreground focus-visible:ring-2"
          >
            {value}
          </Button>
        </TooltipTrigger>
        <TooltipContent className="max-w-64">
          <p className="text-xs">
            Average rating of all {mentees.length} mentees
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

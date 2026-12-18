"use client"

import { useState } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@/src/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/src/components/ui/avatar"
import { EngagementParticipant } from "./types"
import { ParticipantEmail, ProfileNameLink } from "./ParticipantIdentity"
import { PARTICIPANTS_PREVIEW_LIMIT } from "@/src/utils/constants"

export function ParticipantsList({
  attendees
}: {
  attendees: EngagementParticipant[]
}) {
  const [showAll, setShowAll] = useState(false)
  const hasMore = attendees.length > PARTICIPANTS_PREVIEW_LIMIT
  const visible = showAll
    ? attendees
    : attendees.slice(0, PARTICIPANTS_PREVIEW_LIMIT)

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">
        Participants ({attendees.length})
      </span>
      <div className="flex flex-col divide-y divide-foreground/5 rounded-lg border border-foreground/8">
        {visible.map((a, i) => (
          <div
            key={`${a.id}-${i}`}
            className="flex items-center gap-3 px-3 py-2"
          >
            {/* Profile photo, with initials as the fallback */}
            <Avatar className="h-8 w-8 shrink-0">
              <AvatarImage src={a.avatarUrl} alt={a.name} />
              <AvatarFallback className="bg-foreground/5 text-xs font-semibold">
                {a.initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <ProfileNameLink
                id={a.id}
                name={a.name}
                className="text-sm font-medium"
              />
              <ParticipantEmail email={a.email} />
            </div>
          </div>
        ))}
      </div>
      {hasMore && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowAll(!showAll)}
          className="text-muted-foreground hover:text-foreground w-full"
        >
          {showAll ? (
            <>
              <ChevronUp className="mr-1 h-4 w-4" />
              Show less
            </>
          ) : (
            <>
              <ChevronDown className="mr-1 h-4 w-4" />
              Show all ({attendees.length - PARTICIPANTS_PREVIEW_LIMIT} more)
            </>
          )}
        </Button>
      )}
    </div>
  )
}

import { Globe, Lock, Star } from "lucide-react"
import { cn } from "@/src/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/src/components/ui/avatar"
import { FeedbackItem } from "./types"
import { ProfileNameLink } from "./ParticipantIdentity"

interface FeedbackCardProps {
  item: FeedbackItem
  isMentor: boolean
}

export function FeedbackCard({ item, isMentor }: FeedbackCardProps) {
  // We only ever display received feedback, so the label is always the sender's role
  const label = isMentor ? "Mentee's feedback" : "Mentor's feedback"

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-foreground/8 bg-foreground/[0.02] p-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {/* Profile photo, with initials as the fallback */}
          <Avatar className="h-7 w-7 shrink-0">
            <AvatarImage
              src={item.submittedBy.avatarUrl}
              alt={item.submittedBy.name}
            />
            <AvatarFallback className="bg-foreground/10 text-[10px] font-semibold">
              {item.submittedBy.initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <ProfileNameLink
              id={item.submittedBy.id}
              name={item.submittedBy.name}
              className="text-xs font-semibold"
            />
            <p className="text-[10px] text-muted-foreground">{label}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {item.visibility === "private" ? (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground border border-foreground/10 rounded-full px-2 py-0.5">
              <Lock className="h-2.5 w-2.5" />
              Private
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground border border-foreground/10 rounded-full px-2 py-0.5">
              <Globe className="h-2.5 w-2.5" />
              Public
            </span>
          )}
        </div>
      </div>

      {/* Stars */}
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cn(
              "h-4 w-4",
              i <= item.rating
                ? "fill-amber-400 text-amber-400"
                : "fill-none text-muted-foreground/20"
            )}
            strokeWidth={1.5}
          />
        ))}
        <span className="ml-1.5 text-xs text-muted-foreground">
          {item.rating}/5
        </span>
      </div>

      {/* Comment */}
      {item.comment && (
        <p className="text-xs text-foreground/75 leading-relaxed">
          {item.comment}
        </p>
      )}
    </div>
  )
}

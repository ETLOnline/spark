"use client"

import Link from "next/link"
import {
  CheckCircle2,
  Clock,
  Lock,
  Pencil,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
  XCircle
} from "lucide-react"
import { Button } from "@/src/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@/src/components/ui/tooltip"
import { usePermissionChecker } from "@/src/hooks/usePermissionChecker"
import { SelectSessionRequest } from "@/src/db/schema"
import {
  countOverlappingRequests,
  formatSuggestedSlotDates,
  formatTime,
  getStartTimeOptions,
  getUnavailableRangesForRequest,
  isPastDate,
  isSlotFullyBooked,
  LocalAvailabilitySlot,
  myAcceptedRequestsFor,
  myPendingRequestFor,
  myRejectedRequestFor,
  myRescheduledRequestFor,
  othersBookedRequestsFor,
  repeatLabel
} from "./mentorCalendarUtils"

interface SlotListItemProps {
  slot: LocalAvailabilitySlot
  isMyProfile: boolean
  selectedDate: Date
  myRequests: SelectSessionRequest[]
  bookedRequests: SelectSessionRequest[]
  mentorPendingRequests: SelectSessionRequest[]
  mentorAcceptedRequests: SelectSessionRequest[]
  viewerRp: number
  rpThresholdEnabled?: boolean
  rpThresholdValue?: string
  pendingDeleteId: number | null
  onTogglePendingDelete: (slotId: number | null) => void
  onDeleteSeries: (slotId: number) => void
  onDeleteOccurrence: (slotId: number, date: Date) => void
  pendingEditId: number | null
  onTogglePendingEdit: (slotId: number | null) => void
  onEditSlot: (slot: LocalAvailabilitySlot) => void
  onEditOccurrence: (slot: LocalAvailabilitySlot, date: Date) => void
  onRequestSlot: (slot: LocalAvailabilitySlot) => void
  suggestedRequest: SelectSessionRequest | null
  isConfirming?: boolean
  onConfirmSuggestedSlot: (
    slot: LocalAvailabilitySlot,
    requestId: number
  ) => void
}

export function SlotListItem({
  slot,
  isMyProfile,
  selectedDate,
  myRequests,
  bookedRequests,
  mentorPendingRequests,
  mentorAcceptedRequests,
  viewerRp,
  rpThresholdEnabled = false,
  rpThresholdValue = "",
  pendingDeleteId,
  onTogglePendingDelete,
  onDeleteSeries,
  onDeleteOccurrence,
  pendingEditId,
  onTogglePendingEdit,
  onEditSlot,
  onEditOccurrence,
  onRequestSlot,
  suggestedRequest,
  isConfirming,
  onConfirmSuggestedSlot
}: SlotListItemProps) {
  const { permissionChecker, canAccess } = usePermissionChecker("global")
  const thresholdValue = parseInt(rpThresholdValue, 10)
  // Super admins can view slots but must never see the actual request action
  const canRequestSession =
    canAccess("mentorship.session.request") && !permissionChecker?.isSuperAdmin
  const mentorPendingCount = isMyProfile
    ? countOverlappingRequests(slot, selectedDate, mentorPendingRequests)
    : 0
  const mentorAcceptedCount = isMyProfile
    ? countOverlappingRequests(slot, selectedDate, mentorAcceptedRequests)
    : 0
  const rescheduledRequest = !isMyProfile
    ? myRescheduledRequestFor(slot, selectedDate, myRequests)
    : undefined
  const rejectedRequest = !isMyProfile
    ? myRejectedRequestFor(slot, selectedDate, myRequests)
    : undefined
  const canManage = isMyProfile && !isPastDate(selectedDate)
  return (
    <div className="rounded-lg border border-foreground/8 text-sm overflow-hidden">
      {/* Slot info row */}
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {slot.session_type === "group" ? (
            <Users className="h-4 w-4 text-muted-foreground shrink-0" />
          ) : (
            <User className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
          <div className="min-w-0">
            <p className="truncate">
              {formatTime(slot.start_time)} – {formatTime(slot.end_time)}
            </p>
            <p className="text-xs text-muted-foreground">{repeatLabel(slot)}</p>
          </div>
          <span className="text-xs text-muted-foreground border border-foreground/10 rounded px-1.5 py-0.5 shrink-0">
            {slot.session_type === "group" ? "Group" : "1-on-1"}
          </span>
        </div>
        {canManage && mentorAcceptedCount > 0 && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="h-6 w-6 flex items-center justify-center shrink-0 rounded text-muted-foreground/40 cursor-not-allowed ml-2">
                  <Trash2 className="h-3.5 w-3.5" />
                </span>
              </TooltipTrigger>
              <TooltipContent>
                Can't delete — this slot has a confirmed session
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
        {canManage && mentorAcceptedCount === 0 && (
          <div className="flex items-center gap-1 shrink-0 ml-2">
            <button
              onClick={() => {
                if (slot.repeat_type === "none") {
                  onEditSlot(slot)
                } else {
                  onTogglePendingEdit(
                    pendingEditId === slot.id ? null : slot.id
                  )
                }
              }}
              className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() =>
                onTogglePendingDelete(
                  pendingDeleteId === slot.id ? null : slot.id
                )
              }
              className="h-6 w-6 flex items-center justify-center rounded text-destructive hover:bg-destructive/10 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Mentor's own view: activity from all mentees, linking to the inbox to act on it */}
      {isMyProfile && (mentorPendingCount > 0 || mentorAcceptedCount > 0) && (
        <Link
          href="/profile/session-requests"
          className="flex items-center gap-3 px-3 py-2 border-t border-foreground/8 text-xs hover:bg-foreground/[0.02] transition-colors"
        >
          {mentorPendingCount > 0 && (
            <span className="flex items-center gap-1 text-amber-600 font-medium">
              <Clock className="h-3 w-3" />
              {mentorPendingCount} pending
            </span>
          )}
          {mentorAcceptedCount > 0 && (
            <span className="flex items-center gap-1 text-emerald-500 font-medium">
              <CheckCircle2 className="h-3 w-3" />
              {mentorAcceptedCount} confirmed
            </span>
          )}
        </Link>
      )}

      {/* Confirmed sessions THIS mentee already has here */}
      {!isMyProfile &&
        myAcceptedRequestsFor(slot, selectedDate, myRequests).map((r) => (
          <div
            key={r.id}
            className="flex items-center gap-1.5 px-3 py-2 border-t border-foreground/8 text-xs text-emerald-500 font-medium"
          >
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            Booked {formatTime(r.start_time)} – {formatTime(r.end_time)}
          </div>
        ))}

      {/* Hours already taken by other mentees */}
      {!isMyProfile &&
        othersBookedRequestsFor(
          slot,
          selectedDate,
          myRequests,
          bookedRequests
        ).map((r) => (
          <div
            key={r.id}
            className="flex items-center gap-1.5 px-3 py-2 border-t border-foreground/8 text-xs text-muted-foreground font-medium"
          >
            <Lock className="h-3 w-3 shrink-0" />
            {formatTime(r.start_time)} – {formatTime(r.end_time)} Booked
          </div>
        ))}

      {/* Request action — viewer only, and only if permitted to request sessions */}
      {!isMyProfile &&
        canRequestSession &&
        (myAcceptedRequestsFor(slot, selectedDate, myRequests).length >
        0 ? null : isSlotFullyBooked(slot, selectedDate, bookedRequests) ? (
          <div className="flex items-center gap-1.5 px-3 py-2 border-t border-foreground/8 text-xs text-muted-foreground font-medium">
            <Lock className="h-3 w-3" />
            Booked
          </div>
        ) : myAcceptedRequestsFor(slot, selectedDate, myRequests).length >
          0 ? null : suggestedRequest !== null ? (
          <div className="px-3 py-2 border-t border-foreground/8">
            <Button
              variant="outline"
              size="sm"
              className="w-full border-purple-500/30"
              loading={isConfirming}
              onClick={(e) => {
                e.currentTarget.blur()
                onConfirmSuggestedSlot(slot, suggestedRequest.id)
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
              Confirm Suggested Slot
            </Button>
          </div>
        ) : rescheduledRequest ? (
          <div className="flex items-center gap-1.5 px-3 py-2 border-t border-foreground/8 text-xs text-purple-500 font-medium">
            <Sparkles className="h-3 w-3" />
            New slot suggested for{" "}
            {formatSuggestedSlotDates(rescheduledRequest)} — check below
          </div>
        ) : myPendingRequestFor(slot, selectedDate, myRequests) ? (
          <div className="flex items-center gap-1.5 px-3 py-2 border-t border-foreground/8 text-xs text-amber-600 font-medium">
            <Clock className="h-3 w-3" />
            Request pending
          </div>
        ) : rejectedRequest ? (
          <div className="flex flex-col gap-0.5 px-3 py-2 border-t border-foreground/8 text-xs text-destructive font-medium">
            <span className="flex items-center gap-1.5">
              <XCircle className="h-3 w-3" />
              Request rejected
            </span>
            {rejectedRequest.reject_reason && (
              <span className="text-muted-foreground font-normal pl-[18px]">
                {rejectedRequest.reject_reason}
              </span>
            )}
          </div>
        ) : getStartTimeOptions(
            slot,
            getUnavailableRangesForRequest(
              slot,
              selectedDate,
              myRequests,
              bookedRequests
            )
          ).length === 0 ? (
          <div className="flex items-center gap-1.5 px-3 py-2 border-t border-foreground/8 text-xs text-muted-foreground font-medium">
            <Clock className="h-3 w-3" />
            This time has passed
          </div>
        ) : rpThresholdEnabled && viewerRp < thresholdValue ? (
          <div className="px-3 py-2 border-t border-foreground/8">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="w-full inline-block">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled
                      className="w-full pointer-events-none opacity-50"
                    >
                      <Lock className="h-3.5 w-3.5 mr-1.5" />
                      Request this Slot
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <p>
                    Earn {thresholdValue - viewerRp} more RP to request this
                    slot
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        ) : (
          <div className="px-3 py-2 border-t border-foreground/8">
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={(e) => {
                e.currentTarget.blur()
                onRequestSlot(slot)
              }}
            >
              Request this Slot
            </Button>
          </div>
        ))}

      {/* Inline edit-scope choice — only for recurring slots */}
      {canManage && pendingEditId === slot.id && (
        <div className="flex items-center gap-2 px-3 py-2 border-t border-foreground/8 bg-primary/5">
          <p className="text-xs text-muted-foreground flex-1">Edit:</p>
          <button
            onClick={() => onEditOccurrence(slot, selectedDate)}
            className="text-xs px-2 py-1 rounded border border-primary/30 text-primary hover:bg-primary/10 transition-colors whitespace-nowrap"
          >
            This date
          </button>
          <button
            onClick={() => onEditSlot(slot)}
            className="text-xs px-2 py-1 rounded bg-primary text-primary-foreground hover:bg-primary/80 transition-colors whitespace-nowrap"
          >
            All dates
          </button>
          <button
            onClick={() => onTogglePendingEdit(null)}
            className="h-5 w-5 flex items-center justify-center rounded text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Inline delete confirmation — one-time slots get a single confirm
          (there's no "this date" vs "all dates" distinction to make);
          recurring slots get the scope choice. */}
      {canManage && pendingDeleteId === slot.id && (
        <div className="flex items-center gap-2 px-3 py-2 border-t border-foreground/8 bg-destructive/5">
          <p className="text-xs text-muted-foreground flex-1">
            {slot.repeat_type === "none" ? "Remove this slot?" : "Remove:"}
          </p>
          {slot.repeat_type === "none" ? (
            <button
              onClick={() => onDeleteSeries(slot.id)}
              className="text-xs px-2 py-1 rounded bg-destructive text-destructive-foreground hover:bg-destructive/80 transition-colors whitespace-nowrap"
            >
              Remove
            </button>
          ) : (
            <>
              <button
                onClick={() => onDeleteOccurrence(slot.id, selectedDate)}
                className="text-xs px-2 py-1 rounded border border-destructive/30 text-destructive hover:bg-destructive/10 transition-colors whitespace-nowrap"
              >
                This date
              </button>
              <button
                onClick={() => onDeleteSeries(slot.id)}
                className="text-xs px-2 py-1 rounded bg-destructive text-destructive-foreground hover:bg-destructive/80 transition-colors whitespace-nowrap"
              >
                All dates
              </button>
            </>
          )}
          <button
            onClick={() => onTogglePendingDelete(null)}
            className="h-5 w-5 flex items-center justify-center rounded text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  )
}

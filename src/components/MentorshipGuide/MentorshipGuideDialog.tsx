"use client"

import { useState } from "react"
import { useSetAtom } from "jotai"
import { Button } from "@/src/components/ui/button"
import { Checkbox } from "@/src/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/src/components/ui/dialog"
import { Label } from "@/src/components/ui/label"
import { useToast } from "@/src/hooks/use-toast"
import { useServerAction } from "@/src/hooks/useServerAction"
import { AcknowledgeMentorshipGuideAction } from "@/src/server-actions/profile/profile"
import { userStore } from "@/src/store/user/userStore"
import { MENTORSHIP_GUIDE_SUBTITLE, MENTORSHIP_GUIDE_TITLE } from "./constants"
import MentorshipGuideContent from "./MentorshipGuideContent"

interface MentorshipGuideDialogProps {
  open: boolean
  /** Called once the acknowledgement is saved, for what should happen next. */
  onAcknowledged?: () => void
}

/**
 * Mandatory Mentorship Guide. There is deliberately no onOpenChange and no
 * close button: Esc and outside clicks do nothing, so the only way out is to
 * tick the checkbox and continue.
 */
export default function MentorshipGuideDialog({
  open,
  onAcknowledged
}: MentorshipGuideDialogProps) {
  const [checked, setChecked] = useState(false)
  const setAuthUser = useSetAtom(userStore.AuthUser)
  const { toast } = useToast()
  const [saving, , , acknowledgeGuide] = useServerAction(
    AcknowledgeMentorshipGuideAction
  )

  const handleContinue = async () => {
    if (!checked || saving) return

    const res = await acknowledgeGuide()
    if (!res?.success) {
      toast({
        title: "Something went wrong. Please try again.",
        variant: "destructive",
        duration: 3000
      })
      return
    }

    // Keep the loaded user in sync so the guide doesn't open again
    setAuthUser((prev) =>
      prev?.profile
        ? {
            ...prev,
            profile: { ...prev.profile, mentorship_guide_acknowledged: true }
          }
        : prev
    )
    onAcknowledged?.()
  }

  return (
    <Dialog open={open}>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-0 p-0 sm:max-w-2xl [&>button]:hidden">
        <DialogHeader className="shrink-0 border-b p-6">
          <DialogTitle>{MENTORSHIP_GUIDE_TITLE}</DialogTitle>
          <DialogDescription>{MENTORSHIP_GUIDE_SUBTITLE}</DialogDescription>
        </DialogHeader>

        {/* Focusable so it can be scrolled with the keyboard */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Mentorship Guide"
          className="min-h-0 flex-1 overflow-y-auto p-6 focus-visible:outline-none"
        >
          <MentorshipGuideContent />
        </div>

        <div className="flex shrink-0 flex-col gap-4 border-t p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Checkbox
              id="mentorship-guide-checkbox"
              checked={checked}
              onCheckedChange={(value) => setChecked(value === true)}
              disabled={saving}
            />
            <Label
              htmlFor="mentorship-guide-checkbox"
              className="cursor-pointer"
            >
              I have read and understood
            </Label>
          </div>
          <Button
            onClick={handleContinue}
            disabled={!checked || saving}
            loading={saving}
          >
            Continue
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

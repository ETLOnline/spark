"use client"

import { useState } from "react"
import { useAtomValue } from "jotai"
import moment from "moment-timezone"
import { Check, ChevronsUpDown } from "lucide-react"
import { Button } from "../../ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from "../../ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "../../ui/popover"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "../../ui/alert-dialog"
import { cn } from "@/src/lib/utils"
import { useServerAction } from "@/src/hooks/useServerAction"
import useAuthUserRefresh from "@/src/hooks/useAuthUserRefresh"
import { toast } from "@/src/hooks/use-toast"
import { userStore } from "@/src/store/user/userStore"
import {
  GetUpcomingAcceptedBookingsCountAction,
  SetUserTimezoneAction
} from "@/src/server-actions/profile/profile"

// Abbreviation (e.g. "EST", "PKT") is computed for "now" — some zones shift
// abbreviation across DST (EST/EDT), which is expected and correct.
const TIMEZONE_OPTIONS = moment.tz.names().map((zone) => ({
  zone,
  abbr: moment.tz(zone).format("z")
}))

/** Every signed-in user's timezone, shown and editable from the global
 * header — governs how times are shown to them across the app, and, for
 * mentors, how their availability is interpreted when saved. */
function TimezoneSelector() {
  // Reads straight from the shared global auth-user atom, not a separate
  // per-component fetch — every other component reading timezone off this
  // SAME atom (e.g. MentorCalendar.tsx) updates live the moment this one
  // calls refreshAuthUser() below, with no manual page refresh needed.
  const authUser = useAtomValue(userStore.AuthUser)
  const userId = authUser?.unique_id
  const timezone = authUser?.profile?.timezone || null
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  // Zone picked but not yet confirmed — gates the actual save behind a
  // confirmation, since this changes how every time in the app looks to them.
  const [pendingZone, setPendingZone] = useState<string | null>(null)
  // Upcoming accepted bookings this change would affect (as a mentor) —
  // their confirmed time won't move, but the mentee gets notified to
  // recheck, so the mentor should know that up front, not just after.
  const [upcomingBookingCount, setUpcomingBookingCount] = useState(0)

  const { refreshAuthUser } = useAuthUserRefresh()
  const [, , , setUserTimezone] = useServerAction(SetUserTimezoneAction)
  const [, , , getUpcomingBookingsCount] = useServerAction(
    GetUpcomingAcceptedBookingsCountAction
  )

  // Picking a zone from the list just stages it — nothing is saved until
  // confirmed in the dialog below.
  const requestTimezoneChange = (tz: string) => {
    setOpen(false)
    setPendingZone(tz)
    setUpcomingBookingCount(0)
    if (userId) {
      getUpcomingBookingsCount(userId).then((res) => {
        if (res?.success) setUpcomingBookingCount(res.data)
      })
    }
  }

  const confirmTimezoneChange = async () => {
    if (!userId || !pendingZone) return
    const tz = pendingZone
    setSaving(true)
    const res = await setUserTimezone({ userId, timezone: tz })
    setSaving(false)
    setPendingZone(null)
    setUpcomingBookingCount(0)
    if (res?.success) {
      await refreshAuthUser()
      toast({ title: "Timezone updated", duration: 2000 })
    } else {
      toast({
        title: "Failed to update timezone",
        variant: "destructive",
        duration: 2000
      })
    }
  }

  if (!userId) return null

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            role="combobox"
            className="h-8 justify-between font-normal gap-1.5 max-w-[220px]"
            disabled={saving}
          >
            <span className="truncate">
              {timezone
                ? `${timezone} (${moment.tz(timezone).format("z")})`
                : "Select timezone"}
            </span>
            <ChevronsUpDown className="h-3.5 w-3.5 opacity-50 shrink-0" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[280px] p-0" align="end">
          <Command>
            <CommandInput placeholder="Search timezone..." />
            <CommandList>
              <CommandEmpty>No timezone found.</CommandEmpty>
              <CommandGroup>
                {TIMEZONE_OPTIONS.map(({ zone, abbr }) => (
                  <CommandItem
                    key={zone}
                    value={`${zone} ${abbr}`}
                    onSelect={() => requestTimezoneChange(zone)}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        timezone === zone ? "opacity-100" : "opacity-0"
                      )}
                    />
                    {zone} ({abbr})
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <AlertDialog
        open={!!pendingZone}
        onOpenChange={(isOpen) => !isOpen && !saving && setPendingZone(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change your timezone?</AlertDialogTitle>
            <AlertDialogDescription>
              Do you really want to change your timezone to{" "}
              <strong>
                {pendingZone} (
                {pendingZone && moment.tz(pendingZone).format("z")})
              </strong>
              ? Every time shown across the app will update to match.
              {upcomingBookingCount > 0 && (
                <>
                  {" "}
                  You have {upcomingBookingCount} upcoming session
                  {upcomingBookingCount > 1 ? "s" : ""} — confirmed booking
                  times won't change, but{" "}
                  {upcomingBookingCount > 1 ? "those mentees" : "that mentee"}{" "}
                  will be notified to recheck.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmTimezoneChange}
              disabled={saving}
            >
              Change Timezone
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export default TimezoneSelector

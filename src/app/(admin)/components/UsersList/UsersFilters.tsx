"use client"

import { useEffect, useState } from "react"
import { Filter } from "lucide-react"
import { Button } from "@/src/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger
} from "@/src/components/ui/drawer"
import { Label } from "@/src/components/ui/label"
import { ScrollArea } from "@/src/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/src/components/ui/select"
import {
  EMPTY_USERS_LIST_FILTERS,
  USER_PROFILE_STATUS_OPTIONS,
  USER_VERIFICATION_OPTIONS,
  UsersListFilters
} from "./usersListData"

interface Props {
  // filters currently applied to the table
  filters: UsersListFilters
  onApplyFilters: (filters: UsersListFilters) => void
}

// Filters drawer for the admin Users table — same pattern as the project
// task filters (TaskFilters): pick values, then Apply or Clear.
export function UsersFilters({ filters, onApplyFilters }: Props) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<UsersListFilters>(filters)

  // each time the drawer opens, start from the filters already applied
  useEffect(() => {
    if (open) setDraft(filters)
  }, [open, filters])

  const appliedCount =
    (filters.verification !== "all" ? 1 : 0) +
    (filters.profileStatus !== "all" ? 1 : 0)

  const clearFilters = () => {
    setDraft(EMPTY_USERS_LIST_FILTERS)
    onApplyFilters(EMPTY_USERS_LIST_FILTERS)
  }

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button variant="outline" className="gap-2 bg-transparent">
          <Filter className="h-4 w-4" />
          Filters{appliedCount > 0 && ` (${appliedCount})`}
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <ScrollArea className="max-h-[80dvh] overflow-y-auto">
          <div className="mx-auto w-full max-w-sm">
            <DrawerHeader>
              <DrawerTitle>Filter Users</DrawerTitle>
              <DrawerDescription>
                Filter users by profile status and verification status
              </DrawerDescription>
            </DrawerHeader>

            <div className="p-4 space-y-4">
              {/* Profile Status Filter */}
              <div className="space-y-2">
                <Label>Profile Status</Label>
                <Select
                  value={draft.profileStatus}
                  onValueChange={(value) =>
                    setDraft((prev) => ({
                      ...prev,
                      profileStatus: value as UsersListFilters["profileStatus"]
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select profile status">
                      {
                        USER_PROFILE_STATUS_OPTIONS.find(
                          (o) => o.value === draft.profileStatus
                        )?.label
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {USER_PROFILE_STATUS_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Verification Status Filter */}
              <div className="space-y-2">
                <Label>Verification Status</Label>
                <Select
                  value={draft.verification}
                  onValueChange={(value) =>
                    setDraft((prev) => ({
                      ...prev,
                      verification: value as UsersListFilters["verification"]
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select verification">
                      {
                        USER_VERIFICATION_OPTIONS.find(
                          (o) => o.value === draft.verification
                        )?.label
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {USER_VERIFICATION_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DrawerFooter>
              <DrawerClose asChild>
                <Button variant="outline" onClick={clearFilters}>
                  Clear Filters
                </Button>
              </DrawerClose>
              <DrawerClose asChild>
                <Button onClick={() => onApplyFilters(draft)}>
                  Apply Filters
                </Button>
              </DrawerClose>
            </DrawerFooter>
          </div>
        </ScrollArea>
      </DrawerContent>
    </Drawer>
  )
}

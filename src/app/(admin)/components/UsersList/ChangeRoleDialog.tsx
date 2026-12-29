"use client"

import { useEffect, useState } from "react"
import { Button } from "@/src/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/src/components/ui/dialog"
import { Label } from "@/src/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/src/components/ui/radio-group"
import Loader from "@/src/components/common/Loader/Loader"
import { useToast } from "@/src/hooks/use-toast"
import { useServerAction } from "@/src/hooks/useServerAction"
import {
  ChangeUserGlobalRoleAction,
  GetAssignableGlobalRolesAction
} from "@/src/server-actions/Admin/AdminUsers"
import { SelectUser } from "@/src/db/schema"
import { FormatUserName } from "@/src/utils/helpers"

type GlobalRole = { id: number; name: string }

type ChangeRoleDialogProps = {
  // the user whose role is being changed; null = dialog closed
  user: SelectUser | null
  onClose: () => void
  onRoleChanged: () => void
}

// Super admin modal to replace a user's global role (persona)
export function ChangeRoleDialog({
  user,
  onClose,
  onRoleChanged
}: ChangeRoleDialogProps) {
  const { toast } = useToast()
  const [roles, setRoles] = useState<GlobalRole[]>([])
  const [selectedRoleId, setSelectedRoleId] = useState<string>("")

  const [loadingRoles, , , getRoles] = useServerAction(
    GetAssignableGlobalRolesAction
  )
  const [saving, , , changeRole] = useServerAction(ChangeUserGlobalRoleAction)

  // roles are fetched once, the first time the dialog opens
  useEffect(() => {
    if (!user || roles.length) return
    getRoles().then((res) => {
      if (res?.success && res.data) setRoles(res.data)
    })
  }, [user])

  const currentRole = user?.roles?.find(
    (ur) => ur.role?.role_type === "GLOBAL"
  )?.role

  // preselect the user's current global role each time the dialog opens
  useEffect(() => {
    setSelectedRoleId(currentRole ? String(currentRole.id) : "")
  }, [user])

  const save = async () => {
    if (!user || !selectedRoleId) return
    const res = await changeRole(user.unique_id, Number(selectedRoleId))
    if (res?.success && res.data) {
      toast({
        title: "Role updated",
        description: `${FormatUserName(user.first_name, user.last_name)} is now ${res.data.name}.`
      })
      onRoleChanged()
      onClose()
    } else {
      toast({
        title: "Something went wrong",
        description: res?.error || "Failed to change role",
        variant: "destructive"
      })
    }
  }

  const unchanged = String(currentRole?.id ?? "") === selectedRoleId

  return (
    <Dialog
      open={!!user}
      onOpenChange={(open) => !open && !saving && onClose()}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change role</DialogTitle>
          <DialogDescription>
            {user && FormatUserName(user.first_name, user.last_name)} (
            {user?.email}) will get the new role&apos;s permissions right away.
            Their scope roles stay the same.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label className="text-sm font-medium">Global role</Label>

          {loadingRoles && !roles.length ? (
            <div className="flex justify-center py-6">
              <Loader />
            </div>
          ) : (
            <RadioGroup
              value={selectedRoleId}
              onValueChange={setSelectedRoleId}
              className="gap-2"
            >
              {roles.map((role) => (
                <Label
                  key={role.id}
                  htmlFor={`global-role-${role.id}`}
                  className="flex cursor-pointer items-center gap-3 rounded-md border p-3 font-normal hover:bg-muted/50"
                >
                  <RadioGroupItem
                    id={`global-role-${role.id}`}
                    value={String(role.id)}
                  />
                  <span className="flex-1">{role.name}</span>
                  {role.id === currentRole?.id && (
                    <span className="text-xs text-muted-foreground">
                      Current
                    </span>
                  )}
                </Label>
              ))}
            </RadioGroup>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={save}
            loading={saving}
            disabled={!selectedRoleId || unchanged}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

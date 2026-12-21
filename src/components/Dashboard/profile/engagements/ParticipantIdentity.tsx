"use client"

import Link from "next/link"
import { Mail } from "lucide-react"
import { cn } from "@/src/lib/utils"

/** Participant name that links to their profile (/profile/[unique_id]). */
export function ProfileNameLink({
  id,
  name,
  className
}: {
  id?: string
  name: string
  className?: string
}) {
  if (!id)
    return <span className={cn("block truncate", className)}>{name}</span>

  return (
    <Link
      href={`/profile/${id}`}
      className={cn(
        "block truncate hover:underline hover:text-primary transition-colors",
        className
      )}
    >
      {name}
    </Link>
  )
}

/** Participant email as plain text — renders nothing if there is no email. */
export function ParticipantEmail({
  email,
  className
}: {
  email?: string
  className?: string
}) {
  if (!email) return null

  return (
    <span
      className={cn(
        "flex items-center gap-1 text-xs text-muted-foreground min-w-0",
        className
      )}
    >
      <Mail className="h-3 w-3 shrink-0" />
      <span className="truncate">{email}</span>
    </span>
  )
}

import { Avatar, AvatarFallback, AvatarImage } from "@radix-ui/react-avatar"
import { useAtomValue, useSetAtom } from "jotai"
import Link from "next/link"
import { SelectNotification } from "@/src/db/schema"
import { useServerAction } from "@/src/hooks/useServerAction"
import { MarkNotificationAsReadAction } from "@/src/server-actions/Notification/Notification"
import { notificationStore } from "@/src/store/notification/notificationStore"
import { userStore } from "@/src/store/user/userStore"
import { DEFAULT_TIMEZONE } from "@/src/utils/constants"
import moment from "moment-timezone"
import { useEffect, useRef, useState } from "react"
import ExpandableText from "../posts/ExpandableText"

type NotificationItemProps = {
  activity: SelectNotification
  children?: React.ReactNode
  size?: "sm" | "lg"
  onClose?: () => void
}

// .local() always reads the BROWSER's actual system zone — bypassing the
// viewer's own chosen profile.timezone entirely. `timezone` must be passed
// in explicitly instead.
const formatTime = (
  timestamp: string | Date | null | undefined,
  timezone: string
) => {
  if (!timestamp) {
    return ""
  }
  return moment.utc(timestamp).tz(timezone).format("MMM D, hh:mm A")
}

const NotificationItem: React.FC<NotificationItemProps> = ({
  activity,
  children,
  size = "lg",
  onClose
}) => {
  const [, , , markAsRead] = useServerAction(MarkNotificationAsReadAction)
  const setNotifications = useSetAtom(notificationStore.notifications)
  const viewerTimezone =
    useAtomValue(userStore.AuthUser)?.profile?.timezone || DEFAULT_TIMEZONE

  const markNotificationAsRead = () => {
    markAsRead(activity.id)
    setNotifications((notifications) =>
      notifications.map((n) =>
        n.id !== activity.id ? n : { ...n, is_read: 1 }
      )
    )
  }

  return (
    <div className="flex items-center justify-between py-2 border-b last:border-b-0 max-[622px]:flex-col max-[622px]:items-start max-[622px]:space-x-0 max-[622px]:space-y-4">
      <div className="grid grid-cols-[48px,1fr] gap-3 items-start w-full">
        {/* Avatar column (fixed 48px) */}
        <div className="relative h-12 w-12 ">
          <Avatar>
            <AvatarImage
              src={activity.icon || ""}
              alt={activity.title}
              className="h-full w-full rounded-full object-cover"
            />
            <AvatarFallback className="h-full w-full flex items-center justify-center text-sm">
              {activity.title.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          {activity.is_read === 0 && (
            <span className="absolute top-0 right-0 h-3 w-3 rounded-full bg-sky-500 ring-2 ring-white" />
          )}
        </div>

        {/* Text column (takes rest of the space) */}
        <Link
          href={activity.deep_link || "#"}
          onClick={() => {
            markNotificationAsRead()
            onClose?.()
          }}
          className="min-w-0"
        >
          <p className="text-xs text-muted-foreground">
            {formatTime(activity.created_at, viewerTimezone)}
          </p>
          <p className="text-sm font-medium truncate">{activity.title}</p>
          {activity.body && (
            <>
              <ExpandableText
                className="text-xs text-muted-foreground break-words"
                content={activity.body}
                lines={4}
                isHtml={true}
              />
            </>
          )}
        </Link>
      </div>
      {children}
    </div>
  )
}

export default NotificationItem

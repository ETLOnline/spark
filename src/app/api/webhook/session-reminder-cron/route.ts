import { ClaimSessionsDueForReminder } from "@/src/db/data-access/mentor/query"
import { notifySessionReminders } from "@/src/services/notify/mentor/sessionReminder"

/**
 * Session reminder cron. Called by the Azure scheduler every
 * SESSION_REMINDER_MINUTES_BEFORE (15) minutes. Claims the accepted sessions
 * starting within the next 15 minutes (marking reminder_sent = true, so a
 * session is never picked twice) and queues the reminder email for the
 * mentor and every mentee.
 */
export async function POST(req: Request) {
  try {
    const sessions = await ClaimSessionsDueForReminder()
    const { queued, failed } = await notifySessionReminders(sessions)

    return Response.json({
      success: true,
      data: {
        sessionsClaimed: sessions.length,
        remindersQueued: queued,
        remindersFailed: failed
      }
    })
  } catch (error) {
    console.error("Session reminder cron failed:", error)
    return Response.json(
      { success: false, error: "Failed to send session reminders" },
      { status: 500 }
    )
  }
}

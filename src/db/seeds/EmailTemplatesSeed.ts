import { emailTemplatesTable } from "../schema"
import { db } from "../index"
import { InferInsertModel, sql } from "drizzle-orm"
import fs from "fs"
import path from "path"
import { NotificationEvent } from "@/src/services/notify/types/events"

type NewEmailTemplate = InferInsertModel<typeof emailTemplatesTable>

const loadTemplate = (filename: string) => {
  return fs.readFileSync(
    path.join(process.cwd(), "public/email-templates", filename),
    "utf-8"
  )
}

const templatesToSeed: NewEmailTemplate[] = [
  {
    name: "update_task",
    subject: "Task has been updated",
    body: loadTemplate("update_task.html")
  },
  {
    name: NotificationEvent.NEW_CONNECTION,
    subject: "New Connection",
    body: loadTemplate("new_connection.html")
  },
  {
    name: NotificationEvent.CONNECTION_ACCEPTED,
    subject: "New Connection",
    body: loadTemplate("accept_connection.html")
  },
  {
    name: "project_invite",
    subject: `You've Been Added to a Project - {{projectName}}`,
    body: loadTemplate("project_invite.html")
  },
  {
    name: NotificationEvent.CHAT_INVITE,
    subject: "You've got a new chat",
    body: loadTemplate("chat_invite.html")
  },
  {
    name: NotificationEvent.COMMUNITY_REQUEST,
    subject: "Your Community Request Has Been Submitted",
    body: loadTemplate("submit_community_request.html")
  },
  {
    name: NotificationEvent.ADMIN_NEW_COMMUNITY_REQUEST,
    subject: "New Community Request Submitted",
    body: loadTemplate("admin-community-request-notification.html")
  },
  {
    name: NotificationEvent.COMMUNITY_REQUEST_ACCEPTED,
    subject: "Community Creation Request Approved",
    body: loadTemplate("community_creation_request_approved.html")
  },
  {
    name: NotificationEvent.COMMUNITY_REQUEST_REJECTED,
    subject: "Community Creation Request Declined",
    body: loadTemplate("community_creation_request_decline.html")
  },
  {
    name: NotificationEvent.JOIN_INVITE_EMAIL,
    subject: `You've Been Invited to join spark {{entityType}}!`,
    body: loadTemplate("join_invite_email.html")
  },
  {
    name: NotificationEvent.FEEDBACK_SUBMITTED,
    subject: "We Received Your Feedback - {{userName}}",
    body: loadTemplate("user_message_received.html")
  },
  {
    name: NotificationEvent.NEW_FEEDBACK_ADMIN,
    subject: "New Feedback Received: {{subject}}",
    body: loadTemplate("admin_message_received.html")
  },
  {
    name: NotificationEvent.CONTACT_US_SUBMITTED,
    subject: "We Received Your Message - {{userName}}",
    body: loadTemplate("user_message_received.html")
  },
  {
    name: NotificationEvent.NEW_CONTACT_US_ADMIN,
    subject: "New Contact Us Message: {{subject}}",
    body: loadTemplate("admin_message_received.html")
  },
  {
    name: NotificationEvent.SESSION_SLOT_SUGGESTED,
    subject: "{{mentorName}} suggested new session slots for {{topic}}",
    body: loadTemplate("session_slot_suggested.html")
  },
  {
    name: NotificationEvent.SESSION_SLOT_TIME_CHANGED,
    subject: "{{mentorName}} changed a slot you requested",
    body: loadTemplate("session_slot_time_changed.html")
  },
  {
    name: NotificationEvent.NEW_SESSION_REQUEST,
    subject: "New Session Request from {{menteeName}}",
    body: loadTemplate("new_session_request.html")
  },
  {
    name: NotificationEvent.SESSION_REQUEST_ACCEPTED,
    subject: "{{mentorName}} accepted your session request",
    body: loadTemplate("session_request_response.html")
  },
  {
    name: NotificationEvent.SESSION_REQUEST_REJECTED,
    subject: "{{mentorName}} declined your session request",
    body: loadTemplate("session_request_response.html")
  },
  {
    name: NotificationEvent.SESSION_REMINDER,
    subject: "Reminder: {{sessionTitle}} starts in {{startsIn}}",
    body: loadTemplate("session_reminder.html")
  },
  {
    name: NotificationEvent.IDENTITY_VERIFICATION_OTP,
    subject: "Your Spark verification code",
    body: loadTemplate("identity_verification_otp.html")
  },
  {
    name: NotificationEvent.IDENTITY_VERIFIED,
    subject: "Your identity has been verified",
    body: loadTemplate("identity_verified_success.html")
  },
  {
    name: NotificationEvent.ADVISOR_REQUEST_ACCEPTED,
    subject: "Your advisor request was accepted",
    body: loadTemplate("advisor_request_accepted.html")
  },
  {
    name: NotificationEvent.ADVISOR_REQUEST_REJECTED,
    subject: "Update on your advisor request",
    body: loadTemplate("advisor_request_rejected.html")
  },
  {
    name: NotificationEvent.ADVISOR_REQUEST_EXPIRED,
    subject: "Your advisor request has expired",
    body: loadTemplate("advisor_request_expired.html")
  },
  {
    name: NotificationEvent.ADVISOR_REQUEST_ADVISOR_DECLINED,
    subject: "Update on your advisor request",
    body: loadTemplate("advisor_request_advisor_declined.html")
  },
  {
    name: NotificationEvent.NEW_ADVISOR_REQUEST,
    subject: "New Advisor Request in {{domainName}}",
    body: loadTemplate("new_advisor_request.html")
  },
  {
    name: NotificationEvent.MILESTONE_COMPLETED_PENDING_VERIFICATION,
    subject:
      "{{studentName}} marked a milestone as Complete (Pending Verification)",
    body: loadTemplate("milestone_completed_pending_verification.html")
  }
]

export const EmailTemplatesSeed = async () => {
  return await db.transaction(async (tx) => {
    try {
      console.log("🌱 Seeding email templates...")
      await tx.execute(sql`Truncate email_templates CASCADE ;`)
      // Use the transaction's `insert` method
      await tx.insert(emailTemplatesTable).values(templatesToSeed)

      console.log("✅ Email template seeding complete.")
    } catch (error) {
      console.error("❌ Error seeding email templates:", error)
      tx.rollback() // Roll back the transaction on failure
      process.exit(1)
    }
  })
}

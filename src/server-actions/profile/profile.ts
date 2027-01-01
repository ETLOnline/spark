"use server"
import moment from "moment-timezone"
import { InsertProfile, SelectProfile } from "@/src/db/schema"
import { CreateServerAction } from ".."
import {
  createUserProfile,
  SearchUserProfile,
  updateUserProfile
} from "@/src/db/data-access/profile/query"
import {
  GetMenteeIdsWithUpcomingAcceptedBookings,
  GetUpcomingAcceptedBookingsByMentee
} from "@/src/db/data-access/mentor/query"
import { AddsuccessfulReferralAction } from "../Referrals/referrals"
import { AddRewardAction } from "../Reward/Reward"
import { ActivityTypes } from "@/src/types/Rewards/rewards"
import { AuthUserAction } from "../User/AuthUserAction"
import { GetUserPermissionsParsedAction } from "../UserRoles/UserRole"
import { PermissionChecker } from "@/src/lib/PermissionCheker"
import { permissions } from "@/src/utils/constants"

import { SendSystemNotification } from "@/src/services/system-notification/SystemNotification.utils"
import { sendPushNotification } from "@/src/services/notifications/PushNotification.utils"
import { createAbsoluteUrl } from "@/src/utils/clientHelper"
import { DEFAULT_TIMEZONE } from "@/src/utils/constants"
import { splitUtcToLocal } from "@/src/utils/timezone"

/**
 * Turns the signed-in advisor's "Provide Advisory" preference on or off.
 * Only users who can receive advisor requests may change it; when false,
 * GetEligibleAdvisorsForDomain leaves them out of advisor request routing.
 */
export const SetProvideAdvisoryAction = CreateServerAction(
  true,
  async (enabled: boolean) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { success: false, error: "Unauthorised" }

      const permsResponse = await GetUserPermissionsParsedAction(
        authUser.unique_id
      )
      if (!permsResponse.success) {
        return { success: false, error: permsResponse.error }
      }
      const permissionChecker = new PermissionChecker(
        "global",
        permsResponse.data,
        false
      )
      if (
        !permissionChecker.canAccess(
          `advisory.${permissions.advisory.canReceiveAdvisorRequest}`
        )
      ) {
        return {
          success: false,
          error: "You do not have permission to provide advisory"
        }
      }

      const updatedProfile = await updateUserProfile(authUser.unique_id, {
        provide_advisory: enabled
      })
      if (!updatedProfile) {
        return { success: false, error: "Profile not found" }
      }

      return {
        success: true,
        data: { provide_advisory: updatedProfile.provide_advisory }
      }
    } catch (error) {
      console.error("SetProvideAdvisoryAction error:", error)
      return { success: false, error: "Failed to update advisory preference" }
    }
  }
)

/**
 * Marks the Mentorship Guide as read for the signed-in user. The user comes
 * from the session, never from the client.
 */
export const AcknowledgeMentorshipGuideAction = CreateServerAction(
  true,
  async () => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser) return { success: false, error: "Unauthorised" }

      const updatedProfile = await updateUserProfile(authUser.unique_id, {
        mentorship_guide_acknowledged: true
      })
      if (!updatedProfile) {
        return { success: false, error: "Profile not found" }
      }

      return { success: true }
    } catch (error) {
      console.error("AcknowledgeMentorshipGuideAction error:", error)
      return { success: false, error: "Failed to save acknowledgement" }
    }
  }
)

export const createUserProfileAction = CreateServerAction(
  true,
  async (profileData: InsertProfile) => {
    try {
      const profile = await createUserProfile(profileData)

      return { success: true, data: profile }
    } catch (error) {
      return { error: error }
    }
  }
)

export const GetProfileVerificationStatusAction = CreateServerAction(
  true,
  async (userId: string) => {
    try {
      const profile = await SearchUserProfile(userId)

      return {
        success: true,
        data: {
          email: profile?.email ?? null,
          verified: profile?.verified ?? false
        }
      }
    } catch (error) {
      return { error: error }
    }
  }
)

export const updateUserProfileAction = CreateServerAction(
  true,
  async (userId: string, profileData: Partial<SelectProfile>) => {
    try {
      const updatedProfile = await updateUserProfile(userId, profileData)

      return { success: true, data: updatedProfile }
    } catch (error) {
      return { error: error }
    }
  }
)

/** Count of a mentor's upcoming accepted bookings — shown in the timezone
 * confirm dialog itself, before they change zones, so they know up front
 * that existing bookings are affected (not just the mentees, after the
 * fact). Zero for anyone who isn't a mentor with active bookings. */
export const GetUpcomingAcceptedBookingsCountAction = CreateServerAction(
  true,
  async (userId: string) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser || authUser.unique_id !== userId) {
        return { error: "Unauthorised" }
      }

      const menteeIds = await GetMenteeIdsWithUpcomingAcceptedBookings(
        userId,
        moment().format("YYYY-MM-DD")
      )
      return { success: true, data: menteeIds.length }
    } catch (error) {
      console.error("GetUpcomingAcceptedBookingsCountAction error:", error)
      return { error: "Failed to check upcoming bookings" }
    }
  }
)

export const SetUserTimezoneAction = CreateServerAction(
  true,
  async (payload: { userId: string; timezone: string }) => {
    try {
      const authUser = await AuthUserAction()
      if (!authUser || authUser.unique_id !== payload.userId) {
        return { error: "Unauthorised" }
      }
      if (!moment.tz.zone(payload.timezone)) {
        return { error: "Invalid timezone" }
      }

      const previousProfile = await SearchUserProfile(payload.userId)
      const previousTimezone = previousProfile?.timezone || DEFAULT_TIMEZONE

      await updateUserProfile(payload.userId, { timezone: payload.timezone })

      // Personalized per mentee (not one shared broadcast) — each mentee's
      // own earliest upcoming booking is converted to THEIR OWN zone, so the
      // notification states the actual date/time they'll see rather than a
      // generic "go recheck" nudge.
      if (previousTimezone !== payload.timezone) {
        const bookings = await GetUpcomingAcceptedBookingsByMentee(
          payload.userId,
          moment().format("YYYY-MM-DD")
        )
        if (bookings.length > 0) {
          const mentorName =
            `${authUser.first_name} ${authUser.last_name}`.trim()
          const results = await Promise.allSettled(
            bookings.map(async (booking) => {
              const { date, time } = booking.startAt
                ? splitUtcToLocal(booking.startAt, booking.menteeTimezone)
                : { date: booking.sessionDate, time: booking.startTime }
              const sessionLabel = `${moment(date, "YYYY-MM-DD").format("ddd, MMM D")} at ${moment(time, "HH:mm").format("h:mm A")}`
              const template = {
                title: "Your mentor changed their timezone",
                body: `${mentorName} updated their timezone. Your upcoming session is ${sessionLabel} (your time zone) — check their availability page if anything looks off.`,
                deep_link: createAbsoluteUrl(
                  `/profile/${payload.userId}/availability`
                ),
                icon: authUser.profile_url || ""
              }
              await SendSystemNotification({
                user_id: authUser.unique_id,
                receivers: [booking.menteeId],
                template
              })
              await sendPushNotification({
                receivers: [booking.menteeId],
                template
              })
            })
          )
          // The timezone was already saved above — a notification failure
          // here must not turn into a false "Failed to update timezone" error.
          results.forEach((result) => {
            if (result.status === "rejected") {
              console.error(
                "SetUserTimezoneAction notification error:",
                result.reason
              )
            }
          })
        }
      }

      return { success: true }
    } catch (error) {
      console.error("SetUserTimezoneAction error:", error)
      return { error: "Failed to update timezone" }
    }
  }
)

export const userProfileCompletionAction = CreateServerAction(
  true,
  async (
    userId: string,
    profileData: Partial<SelectProfile>,
    referral_id?: string
  ) => {
    try {
      // step 1: update profile and update is_profile_completed to true
      const updatedProfile = await updateUserProfile(userId, profileData)

      // step 2: add reward for profile-complition
      if (updatedProfile.is_profile_completed === 1) {
        await AddRewardAction(ActivityTypes.ProfileComplete, userId)
      }

      // step 3: if referral_id exists, add entry to successful referrals and add reward for referral
      if (referral_id) {
        await AddsuccessfulReferralAction({
          referrer_user_id: referral_id,
          referred_user_id: userId
        })

        await AddRewardAction(ActivityTypes.SuccessfulReferral, referral_id)
      }

      return { success: true, data: updatedProfile }
    } catch (error) {
      return { error: error }
    }
  }
)

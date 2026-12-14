import { eq } from "drizzle-orm"
import { db } from ".."
import {
  mentorAvailabilityTable,
  mentorAvailabilitySlotsTable,
  profileTable
} from "../schema"
import { toUtcStorage } from "@/src/utils/timezone"
import { DEFAULT_TIMEZONE } from "@/src/utils/constants"

/** One-time backfill: copies every row from the old mentor_availability
 * table into mentor_availability_slots, converting the naive local
 * date/start_time/end_time into real UTC datetimes using each mentor's
 * profile.timezone (defaulting to DEFAULT_TIMEZONE — the zone this app has
 * implicitly assumed since launch — for any mentor who hasn't set one).
 * The old table is left untouched. Safe to re-run: a mentor who already has
 * rows in mentor_availability_slots is skipped entirely, rather than having
 * those rows deleted and re-inserted. */
export const MigrateMentorAvailabilityToSlotsSeed = async () => {
  return await db.transaction(async (tx) => {
    try {
      const oldRows = await tx.select().from(mentorAvailabilityTable)
      console.log(
        `📊 Found ${oldRows.length} rows in mentor_availability to migrate`
      )

      const alreadyMigratedRows = await tx
        .selectDistinct({ mentor_id: mentorAvailabilitySlotsTable.mentor_id })
        .from(mentorAvailabilitySlotsTable)
      const alreadyMigratedMentorIds = new Set(
        alreadyMigratedRows.map((r) => r.mentor_id)
      )

      const timezoneByMentor = new Map<string, string>()
      const touchedMentorIds = new Set<string>()

      let migrated = 0
      let skipped = 0

      for (const row of oldRows) {
        if (alreadyMigratedMentorIds.has(row.mentor_id)) {
          skipped++
          continue
        }

        let timezone = timezoneByMentor.get(row.mentor_id)
        if (!timezone) {
          const [profile] = await tx
            .select({ timezone: profileTable.timezone })
            .from(profileTable)
            .where(eq(profileTable.user_id, row.mentor_id))
            .limit(1)
          timezone = profile?.timezone || DEFAULT_TIMEZONE
          timezoneByMentor.set(row.mentor_id, timezone)
        }

        try {
          const start = toUtcStorage(row.date, row.start_time, timezone)
          const end = toUtcStorage(row.date, row.end_time, timezone)

          await tx.insert(mentorAvailabilitySlotsTable).values({
            mentor_id: row.mentor_id,
            start_time: start,
            end_time: end,
            session_type: row.session_type,
            repeat_type: row.repeat_type,
            // Calendar-date boundaries — carried through as-is, not derived
            // from the UTC-converted datetime, since slicing a UTC string can
            // land on the day before/after the local date originally picked.
            repeat_start_date: row.date,
            repeat_end_date: row.repeat_end_date ?? null,
            timezone
          })

          migrated++
          touchedMentorIds.add(row.mentor_id)
        } catch (rowError) {
          console.warn(
            `⚠️  Skipping mentor_availability.id=${row.id} (mentor ${row.mentor_id}) — ${
              rowError instanceof Error ? rowError.message : rowError
            }`
          )
          skipped++
        }
      }

      console.log(
        `✅ Migration complete — migrated: ${migrated}, skipped: ${skipped}, mentors touched: ${touchedMentorIds.size}`
      )
    } catch (e) {
      console.error("❌ MigrateMentorAvailabilityToSlotsSeed failed:", e)
      tx.rollback()
      process.exit(1)
    }
  })
}

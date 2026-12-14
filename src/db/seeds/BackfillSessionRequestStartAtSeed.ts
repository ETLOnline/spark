import { eq, isNull, or } from "drizzle-orm"
import { db } from ".."
import { sessionRequestsTable } from "../schema"
import { toUtcStorage } from "@/src/components/Dashboard/profile/mentor-calendar/mentorCalendarUtils"

const DEFAULT_TIMEZONE = "Asia/Karachi"

/** One-time backfill: fills start_at/end_at (added after session_requests
 * already had data) from each row's own session_date/start_time/end_time —
 * always interpreted as Asia/Karachi, the zone this app implicitly assumed
 * for every booking before per-user timezones existed (same assumption as
 * MigrateMentorAvailabilityToSlotsSeed; deliberately NOT a mentor/mentee's
 * current profile.timezone, which may have changed since the request was
 * made). Updates existing rows in place (same id) — never inserts. Safe to
 * re-run: only rows still missing start_at/end_at are touched. */
export const BackfillSessionRequestStartAtSeed = async () => {
  const rows = await db
    .select({
      id: sessionRequestsTable.id,
      session_date: sessionRequestsTable.session_date,
      start_time: sessionRequestsTable.start_time,
      end_time: sessionRequestsTable.end_time
    })
    .from(sessionRequestsTable)
    .where(
      or(
        isNull(sessionRequestsTable.start_at),
        isNull(sessionRequestsTable.end_at)
      )
    )

  console.log(
    `📊 Found ${rows.length} session_requests rows missing start_at/end_at`
  )

  let migrated = 0
  let skipped = 0

  for (const row of rows) {
    try {
      const startAt = toUtcStorage(
        row.session_date,
        row.start_time,
        DEFAULT_TIMEZONE
      )
      const endAt = toUtcStorage(
        row.session_date,
        row.end_time,
        DEFAULT_TIMEZONE
      )

      await db
        .update(sessionRequestsTable)
        .set({ start_at: startAt, end_at: endAt })
        .where(eq(sessionRequestsTable.id, row.id))

      migrated++
    } catch (rowError) {
      console.warn(
        `⚠️  Skipping session_requests.id=${row.id} — ${
          rowError instanceof Error ? rowError.message : rowError
        }`
      )
      skipped++
    }
  }

  console.log(
    `✅ Backfill complete — migrated: ${migrated}, skipped: ${skipped}`
  )
}

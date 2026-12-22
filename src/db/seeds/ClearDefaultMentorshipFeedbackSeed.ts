/**
 * ClearDefaultMentorshipFeedbackSeed
 *
 * One-off cleanup for SW-634. Rating-only mentorship recommendations used to
 * be saved with the placeholder text
 * "Recommended based on mentorship session feedback.", which was then shown
 * on profiles. New recommendations now save an empty string instead; this
 * seeder clears the placeholder from existing rows.
 *
 * - Only rows of type 'mentorship' whose content is exactly the placeholder
 *   are touched; real mentor comments are left as they are.
 * - Rows are updated, not deleted, so ratings are kept.
 * - Safe to run more than once: a second run updates 0 rows.
 *
 * Run: npm run db:seed ClearDefaultMentorshipFeedbackSeed
 */

import { sql } from "drizzle-orm"
import { db } from ".."

const DEFAULT_MENTORSHIP_FEEDBACK =
  "Recommended based on mentorship session feedback."

export const ClearDefaultMentorshipFeedbackSeed = async () => {
  try {
    const result = await db.execute(sql`
      UPDATE recommendations
      SET content = '',
          updated_at = CURRENT_TIMESTAMP
      WHERE type = 'mentorship'
        AND TRIM(content) = ${DEFAULT_MENTORSHIP_FEEDBACK}
    `)

    const updated = (result as any).rowCount ?? 0
    if (updated > 0) {
      console.log(
        `✅ Cleared default feedback text from ${updated} mentorship recommendation(s)`
      )
    } else {
      console.log("✅ No mentorship recommendations with default text found")
    }
  } catch (error) {
    console.error("❌ Error clearing default mentorship feedback:", error)
    throw error
  }
}

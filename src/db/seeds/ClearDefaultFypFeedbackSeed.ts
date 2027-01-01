/**
 * ClearDefaultFypFeedbackSeed
 *
 * One-off cleanup, FYP counterpart of ClearDefaultMentorshipFeedbackSeed.
 * Rating-only FYP recommendations used to be saved with the placeholder text
 * "Submitted via FYP Program Feedback", which was then shown on profiles.
 * New recommendations now save an empty string instead (see
 * src/server-actions/ProgramFeedback/ProgramFeedback.ts); this seeder clears
 * the placeholder from existing rows.
 *
 * - Only rows of type 'fyp' whose content is exactly the placeholder are
 *   touched; any real content is left as-is.
 * - Rows are updated, not deleted, so ratings are kept.
 * - Safe to run more than once: a second run updates 0 rows.
 *
 * Run: npm run db:seed ClearDefaultFypFeedbackSeed
 */

import { sql } from "drizzle-orm"
import { db } from ".."

const DEFAULT_FYP_FEEDBACK = "Submitted via FYP Program Feedback"

export const ClearDefaultFypFeedbackSeed = async () => {
  try {
    const result = await db.execute(sql`
      UPDATE recommendations
      SET content = '',
          updated_at = CURRENT_TIMESTAMP
      WHERE type = 'fyp'
        AND TRIM(content) = ${DEFAULT_FYP_FEEDBACK}
    `)

    const updated = (result as any).rowCount ?? 0
    if (updated > 0) {
      console.log(
        `✅ Cleared default feedback text from ${updated} FYP recommendation(s)`
      )
    } else {
      console.log("✅ No FYP recommendations with default text found")
    }
  } catch (error) {
    console.error("❌ Error clearing default FYP feedback:", error)
    throw error
  }
}

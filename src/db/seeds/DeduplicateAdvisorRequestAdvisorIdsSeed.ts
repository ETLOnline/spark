/**
 * DeduplicateAdvisorRequestAdvisorIdsSeed
 *
 * Removes repeated advisor ids from advisor_requests.advisor_ids. Before
 * GetEligibleAdvisorsForDomain used DISTINCT, an advisor matched through more
 * than one role / duplicate role or tag row was stored once per match.
 *
 * Rules:
 * - Same advisor more than once in one request (e.g. [A, A, B, A])
 *   → keep one, in the position of its first occurrence ([A, B]).
 * - Separate requests (even from the same space) are separate rows and are
 *   never merged; only the array inside each request is cleaned.
 * - Requests with no repeats are not touched. Safe to run more than once.
 */

import { sql } from "drizzle-orm"
import { db } from ".."

export const DeduplicateAdvisorRequestAdvisorIdsSeed = async () => {
  try {
    const result = await db.execute(sql`
      UPDATE advisor_requests ar
      SET advisor_ids = (
        SELECT COALESCE(jsonb_agg(d.advisor_id ORDER BY d.first_pos), '[]'::jsonb)
        FROM (
          SELECT e.advisor_id, MIN(e.pos) AS first_pos
          FROM jsonb_array_elements_text(ar.advisor_ids) WITH ORDINALITY AS e(advisor_id, pos)
          GROUP BY e.advisor_id
        ) d
      )
      WHERE jsonb_typeof(ar.advisor_ids) = 'array'
        AND jsonb_array_length(ar.advisor_ids) > (
          SELECT COUNT(DISTINCT x)
          FROM jsonb_array_elements_text(ar.advisor_ids) AS x
        )
    `)

    const updated = (result as any).rowCount ?? 0
    if (updated > 0) {
      console.log(
        `✅ Removed duplicate advisor ids from ${updated} advisor request(s)`
      )
    } else {
      console.log("✅ No advisor requests with duplicate advisor ids found")
    }
  } catch (error) {
    console.error("❌ Error deduplicating advisor request advisor ids:", error)
    throw error
  }
}

/**
 * RenameMilestoneRewardsToTaskSeed
 *
 * One-off text fix for SW-604. The Trust Engine reward rules keyed off
 * "milestone" wording were renamed to "task" wording in the UI, but reward
 * notifications (RewardNotification.tsx) and the Transactions tab
 * (TransactionLedger.tsx) read activity_rules.action_display_name / description
 * live via a join (point_ledger.rule_id -> activity_rules), so existing rows
 * must be updated for both historical and future entries to reflect the change.
 *
 * Editing the seed source (rewards.ts / RewardsSeed.ts) only affects a future
 * re-seed, and re-running RewardsSeed is unsafe (it deletes activity_rules,
 * which point_ledger FKs into). Hence this targeted UPDATE.
 *
 *   rule 10 (milestone_approval): "Milestone Approved" -> "Task Approved"
 *   rule 12 (milestone_verified): "Milestone Verified" -> "Task Verified"
 *
 * FYP milestone workflow strings (channels/.../components/Milestone*) are a
 * different feature and are intentionally left alone.
 *
 * - Guarded on the old value, so a second run updates 0 rows (idempotent).
 * - Excluded from the default seed run.
 *
 * Run: npm run db:seed RenameMilestoneRewardsToTaskSeed
 */

import { sql } from "drizzle-orm"
import { db } from ".."

export const RenameMilestoneRewardsToTaskSeed = async () => {
  try {
    const approval = await db.execute(sql`
      UPDATE activity_rules
      SET action_display_name = 'Task Approved',
          description = 'RP awarded to student when their task is approved by an advisor'
      WHERE rule_id = 10
        AND action_display_name = 'Milestone Approved'
    `)

    const verified = await db.execute(sql`
      UPDATE activity_rules
      SET action_display_name = 'Task Verified',
          description = 'RP for advisor after verifying and approving a student task'
      WHERE rule_id = 12
        AND action_display_name = 'Milestone Verified'
    `)

    const approvalCount = (approval as any).rowCount ?? 0
    const verifiedCount = (verified as any).rowCount ?? 0

    if (approvalCount + verifiedCount > 0) {
      console.log(
        `✅ Renamed reward display names: rule 10 (${approvalCount}), rule 12 (${verifiedCount})`
      )
    } else {
      console.log("✅ Reward display names already renamed; nothing to update")
    }
  } catch (error) {
    console.error("❌ Error renaming milestone reward display names:", error)
    throw error
  }
}

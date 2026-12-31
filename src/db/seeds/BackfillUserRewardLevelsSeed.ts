import { eq } from "drizzle-orm"
import { db } from ".."
import {
  rewardLevelTable,
  userRewardBalanceTable,
  userRewardsLevelTable
} from "../schema"

/** One-time re-sync of each user's stored Trust Engine level
 * (user_rewards_level.level_id) to match their current Reputation Points
 * balance.
 *
 * Why it's needed: the previous GetRewardLevel query excluded the open-ended
 * top level (max_points = null), so SyncUserRewardLevelAction bailed with
 * "Reward level not found" for anyone at/above the highest threshold and never
 * advanced their stored level. The query is fixed in
 * src/db/data-access/reward/query.ts; that fix only re-syncs a user the next
 * time they earn RP, so already-over-threshold users stay stale until then.
 * This backfill corrects them immediately.
 *
 * Mapping mirrors the fixed GetRewardLevel exactly: a point P maps to the
 * level where min_points <= P < max_points, and the open-ended top level
 * (max_points = null) catches everything >= its min_points.
 *
 * Idempotent: recomputes the correct level from current balances and only
 * writes rows whose level actually changes, so re-running touches 0 rows. */
export const BackfillUserRewardLevelsSeed = async () => {
  const levels = await db.select().from(rewardLevelTable)

  if (levels.length === 0) {
    console.log("⚠️  No reward_level rows found — nothing to backfill")
    return
  }

  // Same selection as GetRewardLevel: min <= points AND (max null OR points < max).
  const levelIdForPoints = (points: number): number | null => {
    const match = levels.find(
      (lvl) =>
        points >= lvl.min_points &&
        (lvl.max_points == null || points < lvl.max_points)
    )
    return match?.id ?? null
  }

  // reward_level only ever holds RP levels; scope balances to those reward_id(s).
  const rewardIds = new Set(levels.map((l) => l.reward_id))

  const balances = await db.select().from(userRewardBalanceTable)
  const rpBalances = balances.filter((b) => rewardIds.has(b.reward_id))

  const existingLevels = await db.select().from(userRewardsLevelTable)
  const levelByUser = new Map(existingLevels.map((r) => [r.user_id, r]))

  console.log(`📊 Found ${rpBalances.length} user RP balances to reconcile`)

  let updated = 0
  let inserted = 0
  let unchanged = 0
  let skipped = 0

  for (const balance of rpBalances) {
    const targetLevelId = levelIdForPoints(balance.current_balance)
    if (targetLevelId == null) {
      console.warn(
        `⚠️  No level matched user=${balance.user_id} points=${balance.current_balance} — skipping`
      )
      skipped++
      continue
    }

    const existing = levelByUser.get(balance.user_id)

    if (!existing) {
      await db
        .insert(userRewardsLevelTable)
        .values({ user_id: balance.user_id, level_id: targetLevelId })
      inserted++
      continue
    }

    if (existing.level_id === targetLevelId) {
      unchanged++
      continue
    }

    await db
      .update(userRewardsLevelTable)
      .set({ level_id: targetLevelId })
      .where(eq(userRewardsLevelTable.user_id, balance.user_id))
    updated++
  }

  console.log(
    `✅ User reward levels backfill complete — updated: ${updated}, inserted: ${inserted}, unchanged: ${unchanged}, skipped: ${skipped}`
  )
}

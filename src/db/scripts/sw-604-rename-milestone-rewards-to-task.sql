-- SW-604: Rename reward display names/descriptions from "Milestone" to "Task"
-- for the Trust Engine rewards (NOT the FYP milestone workflow).
--
-- Why: reward notifications (RewardNotification.tsx) and the Transactions tab
-- (TransactionLedger.tsx) render activity_rules.action_display_name / description
-- live via a join (point_ledger.rule_id -> activity_rules). Updating the seed
-- source (rewards.ts / RewardsSeed.ts) only affects a future re-seed, so this
-- one-time UPDATE is required to fix existing rows (and therefore historical
-- + future notifications and transactions).
--
-- Safe to run once on each environment (local/staging/prod). Idempotent.
-- Do NOT re-run `npm run db:seed` for this: RewardsSeed deletes all
-- activity_rules, which point_ledger references via FK.

UPDATE activity_rules
SET action_display_name = 'Task Approved',
    description = 'RP awarded to student when their task is approved by an advisor'
WHERE rule_id = 10;

UPDATE activity_rules
SET action_display_name = 'Task Verified',
    description = 'RP for advisor after verifying and approving a student task'
WHERE rule_id = 12;

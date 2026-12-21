/**
 * BackfillProvideAdvisorySeed
 *
 * One-time backfill for profile.provide_advisory. Turns the flag ON for every
 * user who holds advisory.can_receive_advisor_request through a GLOBAL role
 * (e.g. Industry Partner), so advisors who existed before the "Provide
 * Advisory" toggle keep receiving advisor requests. Everyone else stays false.
 *
 * Run once, right after the migration that adds the column:
 *   npm run db:seed BackfillProvideAdvisorySeed
 *
 * Excluded from the default seed run: running it again would switch the
 * toggle back ON for advisors who have since turned it OFF.
 */

import { sql } from "drizzle-orm"
import { db } from ".."
import { permissions } from "@/src/utils/constants"

const advisorPermissionExists = sql`
  exists (
    select 1
    from user_roles ur
    inner join roles r on r.id = ur.role_id and r.role_type = 'GLOBAL'
    inner join role_permissions rp on rp.role_id = ur.role_id
    inner join permissions p on p.id = rp.permission_id
    where ur.user_id = pr.user_id
      and p.namespace = 'advisory'
      and p.action = ${permissions.advisory.canReceiveAdvisorRequest}
  )
`

export const BackfillProvideAdvisorySeed = async () => {
  try {
    const result = await db.execute(sql`
      update "profile" pr
      set "provide_advisory" = true
      where pr."provide_advisory" = false
        and ${advisorPermissionExists}
    `)

    const updated = (result as any).rowCount ?? (result as any).count ?? 0
    console.log(`✅ Turned Provide Advisory ON for ${updated} advisor(s)`)

    // Advisors without a profile row can't be flagged, so they won't receive
    // advisor requests until they complete their profile and opt in.
    const missing = await db.execute(sql`
      select count(distinct ur.user_id)::int as count
      from user_roles ur
      inner join roles r on r.id = ur.role_id and r.role_type = 'GLOBAL'
      inner join role_permissions rp on rp.role_id = ur.role_id
      inner join permissions p on p.id = rp.permission_id
      where p.namespace = 'advisory'
        and p.action = ${permissions.advisory.canReceiveAdvisorRequest}
        and not exists (select 1 from "profile" pr where pr.user_id = ur.user_id)
    `)
    const missingCount = Number((missing as any)[0]?.count ?? 0)
    if (missingCount > 0) {
      console.warn(
        `⚠️  ${missingCount} advisor(s) have no profile row and were not flagged`
      )
    }
  } catch (error) {
    console.error("❌ Error backfilling provide_advisory:", error)
    throw error
  }
}

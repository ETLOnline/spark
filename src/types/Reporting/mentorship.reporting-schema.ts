import { z } from "zod"
import { RankedUserInfoSchema } from "./utilities.reporting-schema"

export const MentorshipRankingUserSchema = z.object({
  info: RankedUserInfoSchema,
  sessions: z.object({
    total: z.number(),
    completed: z.number(),
    rejected: z.number()
  }),
  feedback: z.object({
    total: z.number()
  })
})

export const MentorshipReportSchema = z.object({
  // Mentor-role users: total headcount, is_mentor_active count, profile.verified
  // count. NOTE: is_mentor_active has no recency logic (title+company filled +
  // ever added >=1 availability slot, no date check) — see module code comment.
  total: z.number(),
  active: z.number(),
  verified: z.number(),
  availability: z.object({
    total_slots: z.number()
  }),
  // Unique users with >=1 completed session as mentee (GetEngagedMenteesTotalRaw).
  // Optional only because snapshots saved before it existed lack it.
  mentees: z
    .object({
      total: z.number()
    })
    .optional(),
  sessions: z.object({
    total: z.number(),
    // Row-level breakdown from GetMentorSessionTotalsRaw:
    // total == pending + overdue + completed + rejected. "overdue" = accepted,
    // past its end time, not completed. Optional only because snapshots saved
    // before it existed lack it (reads aren't re-validated) — treat as 0.
    pending: z.number(),
    overdue: z.number().optional(),
    completed: z.number(),
    rejected: z.number()
  }),
  ranking: z.object({
    users: z.array(MentorshipRankingUserSchema)
  })
})

export type MentorshipReport = z.infer<typeof MentorshipReportSchema>

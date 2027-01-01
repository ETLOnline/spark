import Link from "next/link"
import { Check, ExternalLink, Users } from "lucide-react"
import { LinkAsButton } from "@/src/components/LinkAsButton/LinkAsButton"
import { Card } from "@/src/components/ui/card"
import { MENTORSHIP_GUIDE_HREF } from "./constants"

/** User Guides card that opens the full guide; styled like UserGuideVideoCard. */
export default function MentorshipGuideCard() {
  return (
    <Card className="group h-full overflow-hidden rounded-2xl border border-border/50 shadow-sm hover:shadow-lg hover:border-primary/40 transition-all flex flex-col">
      {/* Thumbnail drawn in code; dark in both themes, like a video cover */}
      <Link
        href={MENTORSHIP_GUIDE_HREF}
        aria-label="View Mentorship Guide"
        className="relative flex aspect-video items-center justify-between gap-3 overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-teal-900 px-6"
      >
        <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />

        <div className="relative">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
            ETL Mentorship Program
          </p>
          <p className="mt-2 text-2xl font-bold leading-tight text-white xl:text-3xl">
            Mentorship
            <br />
            Guide
          </p>
          <p className="mt-2 text-xs text-slate-300">For mentors and mentees</p>
        </div>

        <div className="relative shrink-0 rotate-6 rounded-xl bg-white p-3 shadow-2xl transition-transform duration-300 group-hover:rotate-3 group-hover:scale-105">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary">
            <Users className="h-5 w-5 text-slate-900" />
          </div>
          <div className="mt-3 space-y-2">
            {["w-10", "w-7", "w-8"].map((width) => (
              <div key={width} className="flex items-center gap-2">
                <Check className="h-3 w-3 text-teal-600" />
                <span className={`h-1.5 ${width} rounded-full bg-slate-200`} />
              </div>
            ))}
          </div>
        </div>
      </Link>

      <div className="p-6 flex flex-1 flex-col justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold text-foreground">
            Mentorship Guide
          </h3>
          <p className="mt-2 text-sm text-muted-foreground dark:text-white leading-relaxed">
            Guidelines and responsibilities for mentors and mentees in the ETL
            Mentorship Program.
          </p>
        </div>

        <LinkAsButton
          href={MENTORSHIP_GUIDE_HREF}
          className="rounded-xl font-semibold"
        >
          View Mentorship Guide
          <ExternalLink className="h-4 w-4" />
        </LinkAsButton>
      </div>
    </Card>
  )
}

import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import {
  MENTORSHIP_GUIDE_SUBTITLE,
  MENTORSHIP_GUIDE_TITLE
} from "@/src/components/MentorshipGuide/constants"
import MentorshipGuideContent from "@/src/components/MentorshipGuide/MentorshipGuideContent"

export const metadata: Metadata = { title: "Mentorship Guide" }

/** Read-only Mentorship Guide, for revisiting it from User Guides. */
export default function MentorshipGuidePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-primary/5 pt-32 pb-24 px-6">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/user-guide"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to User Guides
        </Link>

        <div className="mt-8 mb-12 text-center">
          <h1 className="text-4xl md:text-5xl font-bold mb-6 text-primary">
            {MENTORSHIP_GUIDE_TITLE}
          </h1>
          <p className="text-xl text-muted-foreground leading-relaxed">
            {MENTORSHIP_GUIDE_SUBTITLE}
          </p>
        </div>

        <div className="rounded-2xl border border-border/50 bg-card p-6 shadow-sm md:p-10">
          <MentorshipGuideContent />
        </div>
      </div>
    </div>
  )
}

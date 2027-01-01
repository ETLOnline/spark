import Link from "next/link"
import { GUIDE_SECTIONS, HEADING_BY_DEPTH, type GuideBlock } from "./constants"

function GuideBlockView({
  block,
  depth = 0
}: {
  block: GuideBlock
  depth?: number
}) {
  const { Tag, className } =
    HEADING_BY_DEPTH[Math.min(depth, HEADING_BY_DEPTH.length - 1)]

  return (
    <section className="space-y-3">
      <Tag className={className}>{block.title}</Tag>

      {block.intro?.map((text) => (
        <p key={text}>{text}</p>
      ))}

      {block.items && (
        <ul className="list-disc space-y-1.5 pl-5">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}

      {block.links && (
        <ul className="space-y-1.5">
          {block.links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-4 hover:text-primary/80"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {block.blocks?.map((child) => (
        <GuideBlockView key={child.title} block={child} depth={depth + 1} />
      ))}

      {block.outro && <p>{block.outro}</p>}
    </section>
  )
}

/** The Mentorship Guide text; the wording lives in ./constants.ts. */
export default function MentorshipGuideContent() {
  return (
    <div className="space-y-8 break-words text-sm leading-relaxed text-muted-foreground">
      {GUIDE_SECTIONS.map((section) => (
        <GuideBlockView key={section.title} block={section} />
      ))}
    </div>
  )
}

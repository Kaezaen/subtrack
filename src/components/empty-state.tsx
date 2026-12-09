import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

type EmptyStateProps = {
  icon: LucideIcon
  title: string
  description: string
  headingLevel?: 2 | 3
  action?: ReactNode
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  headingLevel = 2,
  action,
}: EmptyStateProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3"

  return (
    <div className="flex items-start gap-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
        <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <Heading className="text-component-title font-semibold text-balance">
          {title}
        </Heading>
        <p className="mt-1 max-w-[48ch] text-small text-pretty text-muted-foreground">
          {description}
        </p>
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    </div>
  )
}

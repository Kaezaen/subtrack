import type { LucideIcon } from "lucide-react"

type MetricCardProps = {
  icon: LucideIcon
  label: string
  description: string
}

export function MetricCard({
  icon: Icon,
  label,
  description,
}: MetricCardProps) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 p-(--panel-spacing) sm:flex sm:flex-col sm:items-start sm:gap-0">
      <dt className="col-start-1 row-start-1 flex items-center gap-2 text-small font-medium sm:mb-4">
        <Icon
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="shrink-0 text-primary"
        />
        {label}
      </dt>
      <dd className="col-start-2 row-span-2 row-start-1 self-center sm:self-auto">
        <span
          aria-hidden="true"
          className="block text-financial font-medium tracking-[-0.04em] text-muted-foreground tabular-nums"
        >
          —
        </span>
        <span className="sr-only">Unavailable</span>
      </dd>
      <dd className="col-start-1 row-start-2 text-caption text-muted-foreground sm:mt-2">
        {description}
      </dd>
    </div>
  )
}

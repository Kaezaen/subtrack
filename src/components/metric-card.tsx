import type { LucideIcon } from "lucide-react"

type MetricCardProps = {
  icon: LucideIcon
  label: string
  description: string
  value: string
}

export function MetricCard({
  icon: Icon,
  label,
  description,
  value,
}: MetricCardProps) {
  return (
    <div className="@container flex min-w-0 flex-col items-start gap-1.5 p-(--panel-spacing)">
      <dt className="flex items-center gap-2 text-small font-medium">
        <Icon
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="shrink-0 text-primary @max-[9.5rem]:hidden"
        />
        {label}
      </dt>
      <dd className="max-w-full [overflow-wrap:anywhere]">
        <span className="block text-[clamp(1.125rem,11cqi,1.875rem)] leading-tight font-medium tracking-[-0.04em] tabular-nums">
          {value}
        </span>
      </dd>
      <dd className="text-caption text-muted-foreground">{description}</dd>
    </div>
  )
}

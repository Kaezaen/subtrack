import { cn } from "cn"
import {
  CalendarClock,
  CircleDollarSign,
  Layers,
  TriangleAlert,
  TrendingUp,
} from "lucide-react"
import { ToggleGroup } from "radix-ui"
import { type ReactNode, useId } from "react"
import { Link } from "react-router"
import { navigation } from "@/app/navigation"
import { MetricCard } from "@/components/metric-card"
import { Button } from "@/components/ui/button"
import { formatMinorUnits } from "@/domain/money"
import type { SpendingTotal } from "@/domain/spending"
import { settingsSections } from "@/features/settings/settings-sections"
import { formatPriceParts } from "@/features/subscriptions/subscription-model"

export type RecurringSummary = {
  monthly: SpendingTotal
  annual: SpendingTotal
  activeSubscriptionCount: number
}

export type ProjectionWindow = 3 | 6 | 12

export function formatTotal(total: SpendingTotal) {
  return total.amountMinor === null
    ? "Unavailable"
    : formatMinorUnits(total.amountMinor, total.currency)
}

export function formatShare(tenths: number | null) {
  return tenths === null
    ? "—"
    : (tenths / 10).toLocaleString("en", { maximumFractionDigits: 1 }) + "%"
}

export function WindowControls<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: Value
  options: readonly { value: Value; label: string }[]
  onChange: (value: Value) => void
}) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(next) => {
        const option = options.find((candidate) => candidate.value === next)
        if (option) onChange(option.value)
      }}
      aria-label={label}
      className="inline-flex max-w-full flex-wrap gap-0.5 rounded-lg border bg-muted/50 p-0.5"
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          className="min-h-11 rounded-md border border-transparent px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:relative focus-visible:z-10 data-[state=on]:border-primary/65 data-[state=on]:bg-accent data-[state=on]:font-semibold data-[state=on]:text-accent-foreground sm:px-3 sm:text-sm forced-colors:data-[state=on]:border-[Highlight]"
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}

export function SpendingPanel({
  title,
  description,
  controls,
  className,
  children,
}: {
  title: string
  description?: string
  controls?: ReactNode
  className?: string
  children: ReactNode
}) {
  const heading = useId()
  return (
    <section
      aria-labelledby={heading}
      className={cn(
        "min-w-0 rounded-lg border bg-card p-(--panel-spacing) text-card-foreground",
        className,
      )}
    >
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            className="text-section-title font-semibold tracking-[-0.025em]"
            id={heading}
          >
            {title}
          </h2>
          {description && (
            <p className="mt-1 max-w-prose text-small text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {controls}
      </header>
      {children}
    </section>
  )
}

function statusDescription(total: SpendingTotal, description: string) {
  if (total.complete) return description
  return total.amountMinor === null
    ? "No amounts can be converted"
    : "Partial total in " + total.currency
}

export function FinancialSummary({
  summary,
  upcoming,
}: {
  summary: RecurringSummary
  upcoming?: { total: SpendingTotal; count: number }
}) {
  const heading = useId()
  return (
    <section aria-labelledby={heading}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id={heading}
          className="text-section-title font-semibold tracking-[-0.025em]"
        >
          Spending snapshot
        </h2>
        <p className="text-small text-muted-foreground">
          Estimates in {summary.monthly.currency}
        </p>
      </div>
      <dl
        className={cn(
          "grid grid-cols-1 divide-y rounded-lg border bg-card text-card-foreground min-[375px]:grid-cols-2 min-[375px]:divide-y-0 min-[375px]:[&>div:nth-child(even)]:border-l",
          upcoming
            ? "min-[375px]:[&>div:nth-child(n+3)]:border-t xl:grid-cols-4 xl:[&>div:nth-child(n+3)]:border-t-0 xl:[&>div:not(:first-child)]:border-l"
            : "min-[375px]:[&>div:last-child]:col-span-2 min-[375px]:[&>div:last-child]:border-t md:grid-cols-3 md:[&>div:last-child]:col-span-1 md:[&>div:last-child]:border-t-0 md:[&>div:last-child]:border-l",
        )}
      >
        <MetricCard
          icon={CircleDollarSign}
          label="Monthly estimate"
          value={formatTotal(summary.monthly)}
          description={statusDescription(
            summary.monthly,
            "Average recurring cost per month",
          )}
        />
        <MetricCard
          icon={TrendingUp}
          label="Annual projection"
          value={formatTotal(summary.annual)}
          description={statusDescription(
            summary.annual,
            "Recurring cost at the current annual rate",
          )}
        />
        <MetricCard
          icon={Layers}
          label="Active subscriptions"
          value={summary.activeSubscriptionCount.toLocaleString("en")}
          description="Services included in projections"
        />
        {upcoming && (
          <MetricCard
            icon={CalendarClock}
            label="Next 7 days"
            value={formatTotal(upcoming.total)}
            description={statusDescription(
              upcoming.total,
              upcoming.count === 1
                ? "1 scheduled payment"
                : upcoming.count + " scheduled payments",
            )}
          />
        )}
      </dl>
      {!summary.monthly.complete && (
        <ConversionNotice
          total={summary.monthly}
          title="Monthly amounts awaiting conversion"
          showRateLink
        />
      )}
    </section>
  )
}

export function ConversionNotice({
  total,
  title,
  showRateLink,
}: {
  total: SpendingTotal
  title: string
  showRateLink?: boolean
}) {
  if (total.complete) return null
  const codes = total.unconverted.map(({ currency }) => currency).join(", ")
  return (
    <div className="mt-3 flex items-start gap-2 rounded-md border bg-muted/35 p-3 text-small [overflow-wrap:anywhere]">
      <TriangleAlert
        size={16}
        className="mt-0.5 shrink-0 text-warning"
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className="font-medium">
          {total.amountMinor === null
            ? "Conversion unavailable"
            : "Partial total"}{" "}
          <span className="font-normal text-muted-foreground">
            · Missing {codes} rates to {total.currency}.
          </span>
        </p>
        <p className="text-muted-foreground">
          {title}{" "}
          <span className="tabular-nums">
            {total.unconverted
              .map(({ currency, amountMinor }) => {
                const { price, currencyLabel } = formatPriceParts(
                  amountMinor,
                  currency,
                )
                return currencyLabel
                  ? price + " (" + currencyLabel + ")"
                  : price
              })
              .join(", ")}
          </span>
        </p>
        {showRateLink && (
          <Button asChild variant="link" className="min-h-11 px-0 underline">
            <Link
              to={`${navigation.settings.path}#${settingsSections.exchangeRates.id}`}
            >
              Manage exchange rates
            </Link>
          </Button>
        )}
      </div>
    </div>
  )
}

export function TotalCell({ total }: { total: SpendingTotal }) {
  return (
    <>
      <span className="tabular-nums [overflow-wrap:anywhere]">
        {formatTotal(total)}
      </span>
      {!total.complete && total.amountMinor !== null && (
        <>
          {" "}
          <span className="inline-block max-w-full text-xs text-muted-foreground [overflow-wrap:anywhere]">
            (partial)
          </span>
        </>
      )}
    </>
  )
}

export const reportCell =
  "px-2 py-2.5 text-left align-top text-small [overflow-wrap:anywhere] first:pl-0 last:pr-0"

export function SpendingDataUnavailable() {
  return (
    <SpendingPanel title="Spending data unavailable">
      <p className="max-w-prose text-small text-muted-foreground">
        Subtrack could not open your local subscription data. See the storage
        notice above for details.
      </p>
    </SpendingPanel>
  )
}

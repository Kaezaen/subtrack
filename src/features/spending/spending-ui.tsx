import { cn } from "cn"
import { TriangleAlert } from "lucide-react"
import { ToggleGroup } from "radix-ui"
import { type ReactNode, useId } from "react"
import { Link } from "react-router"
import { navigation } from "@/app/navigation"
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
  className,
}: {
  label: string
  value: Value
  options: readonly { value: Value; label: string }[]
  onChange: (value: Value) => void
  className?: string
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
      className={cn(
        "inline-flex max-w-full flex-wrap gap-0.5 rounded-xl bg-secondary p-0.5",
        className,
      )}
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          className="min-h-10 flex-1 rounded-lg border border-transparent px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:relative focus-visible:z-10 data-[state=on]:border-input/30 data-[state=on]:bg-card data-[state=on]:font-semibold data-[state=on]:text-accent-foreground lg:min-h-8 forced-colors:data-[state=on]:border-[Highlight]"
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
  headerClassName,
  variant = "bordered",
  children,
}: {
  title: string
  description?: string
  controls?: ReactNode
  className?: string
  headerClassName?: string
  variant?: "bordered" | "surface" | "plain"
  children: ReactNode
}) {
  const heading = useId()
  return (
    <section
      aria-labelledby={heading}
      className={cn(
        "min-w-0",
        variant === "bordered" &&
          "rounded-lg border bg-card p-(--panel-spacing) text-card-foreground",
        variant === "surface" &&
          "rounded-(--surface-radius) bg-card p-(--panel-spacing) text-card-foreground",
        className,
      )}
    >
      <header
        className={cn(
          "mb-3 flex flex-wrap items-start justify-between gap-x-3 gap-y-2",
          headerClassName,
        )}
      >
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

export function formatUnconvertedAmounts(
  total: SpendingTotal,
  { compact = false }: { compact?: boolean } = {},
) {
  return total.unconverted
    .map(({ currency, amountMinor }) => {
      const { price, currencyLabel } = formatPriceParts(amountMinor, currency)
      const showCode =
        currencyLabel &&
        (!compact ||
          currency === "USD" ||
          currency === "SGD" ||
          currency === "AUD")
      return showCode ? price + " (" + currencyLabel + ")" : price
    })
    .join(", ")
}

export const spendingTextLink =
  "inline-flex max-w-full cursor-pointer items-center gap-1 font-semibold text-accent-foreground underline underline-offset-4"

export function ExchangeRateLink({ currencies }: { currencies: string[] }) {
  return (
    <Link
      className={spendingTextLink}
      to={`${navigation.settings.path}#${settingsSections.exchangeRates.id}`}
    >
      {currencies.length === 1
        ? `Set ${currencies[0]} rate`
        : "Manage exchange rates"}
    </Link>
  )
}

export function FinancialSummary({
  summary: { monthly, annual, activeSubscriptionCount },
}: {
  summary: RecurringSummary
}) {
  const heading = useId()
  return (
    <section
      aria-labelledby={heading}
      className="min-w-0 rounded-(--surface-radius) bg-secondary p-4 wrap-anywhere lg:px-6 lg:pt-6 lg:pb-5"
    >
      <h2
        id={heading}
        className="text-body font-semibold text-muted-foreground"
      >
        Monthly estimate
      </h2>
      <p className="mt-1 text-display font-semibold tracking-[-0.04em] tabular-nums min-[375px]:text-[clamp(2.25rem,3.1vw,2.75rem)]">
        {formatTotal(monthly)}
      </p>
      {!monthly.complete && (
        <div className="mt-2 flex items-baseline gap-1.5 text-caption text-warning">
          <TriangleAlert
            size={13}
            className="shrink-0 self-start translate-y-0.5"
            aria-hidden="true"
          />
          <p>
            {monthly.amountMinor === null
              ? "Conversion unavailable"
              : "Partial estimate"}{" "}
            · {formatUnconvertedAmounts(monthly, { compact: true })} awaiting
            conversion.{" "}
            <ExchangeRateLink
              currencies={monthly.unconverted.map(({ currency }) => currency)}
            />
          </p>
        </div>
      )}
      <dl className="mt-3.5 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-3.5 border-t border-muted-foreground/20 pt-2.5 lg:mt-4 lg:pt-3">
        <div>
          <dt className="text-caption text-muted-foreground">
            Annual projection
          </dt>
          <dd className="mt-0.5 text-sm font-semibold tabular-nums lg:text-base">
            {formatTotal(annual)}
          </dd>
          {!annual.complete && (
            <dd className="mt-0.5 text-xs text-warning">
              {annual.amountMinor === null ? "Unavailable" : "Partial"} ·{" "}
              {formatUnconvertedAmounts(annual, { compact: true })} pending
            </dd>
          )}
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">
            Active subscriptions
          </dt>
          <dd className="mt-0.5 text-sm font-semibold tabular-nums lg:text-base">
            {activeSubscriptionCount.toLocaleString("en")}
          </dd>
        </div>
      </dl>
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
            {formatUnconvertedAmounts(total)}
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

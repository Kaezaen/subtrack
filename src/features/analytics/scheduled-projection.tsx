import { CalendarRange } from "lucide-react"
import { lazy } from "react"
import { EmptyState } from "@/components/empty-state"
import type { CurrencyCode } from "@/domain/currencies"
import type { getScheduledSpendingProjection } from "@/domain/spending"
import { ChartFrame } from "@/features/spending/chart-frame"
import { ReportTable } from "@/features/spending/report-table"
import {
  type ProjectionWindow,
  SpendingPanel,
  TotalCell,
  WindowControls,
} from "@/features/spending/spending-ui"
import {
  formatBillingDate,
  formatPriceParts,
} from "@/features/subscriptions/subscription-model"

const ProjectionBars = lazy(async () => ({
  default: (await import("@/features/spending/spending-charts")).ProjectionBars,
}))
const periods = [
  { value: "3", label: "3 months" },
  { value: "6", label: "6 months" },
  { value: "12", label: "12 months" },
] as const
export type ProjectionPeriod = (typeof periods)[number]["value"]
export const projectionMonths = {
  "3": 3,
  "6": 6,
  "12": 12,
} as const satisfies Record<ProjectionPeriod, ProjectionWindow>

const monthFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})
export function monthName(month: string) {
  return monthFormatter.format(new Date(month + "-01T00:00:00Z"))
}

export function ScheduledProjection({
  months,
  period,
  onPeriodChange,
  currency,
  activeCount,
}: {
  months: ReturnType<typeof getScheduledSpendingProjection>
  period: ProjectionPeriod
  onPeriodChange: (value: ProjectionPeriod) => void
  currency: CurrencyCode
  activeCount: number
}) {
  const missing = [
    ...new Set(
      months.flatMap(({ total }) =>
        total.unconverted.map(({ currency }) => currency),
      ),
    ),
  ].sort()
  const last = months.at(-1)
  const hasUnavailable = months.some(({ total }) => total.amountMinor === null)
  const hasPartial = months.some(
    ({ total }) => total.amountMinor !== null && !total.complete,
  )

  return (
    <SpendingPanel
      title="Scheduled spending projection"
      description="Estimated bills from today, grouped by calendar month."
      controls={
        <WindowControls
          label="Projection period"
          value={period}
          options={periods}
          onChange={onPeriodChange}
        />
      }
    >
      {activeCount === 0 || !last ? (
        <EmptyState
          icon={CalendarRange}
          headingLevel={3}
          title="No scheduled spending yet"
          description="Active subscriptions will appear in the months when they are scheduled to bill."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-3 text-small">
            <p className="font-medium tabular-nums">
              {formatBillingDate(months[0].start)} to{" "}
              {formatBillingDate(last.end)}
            </p>
            <p className="text-muted-foreground">
              {months[0].partial
                ? "First month is counted from today"
                : "Full calendar months"}
            </p>
          </div>
          <div className="mt-3 grid min-w-0 gap-1">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-caption text-muted-foreground">
              <span>{currency}</span>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {hasPartial && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="size-3 rounded-xs border border-dashed border-chart-1 bg-chart-1/78"
                    />
                    Partial amount
                  </span>
                )}
                {hasUnavailable && (
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="text-warning">
                      ×
                    </span>
                    Unavailable
                  </span>
                )}
              </div>
            </div>
            <div className="h-52 min-w-0 sm:h-64">
              <ChartFrame>
                <ProjectionBars
                  currency={currency}
                  data={months.map(({ month, total, partial }) => ({
                    id: month,
                    label: monthName(month) + (partial ? " (from today)" : ""),
                    amountMinor: total.amountMinor,
                    incomplete: !total.complete,
                  }))}
                />
              </ChartFrame>
            </div>
          </div>
          {missing.length > 0 && (
            <p className="mt-2 text-small text-muted-foreground">
              Missing {missing.join(", ")} rates to {currency}. Months with
              missing rates show only converted amounts. The data table includes
              amounts in their original currencies.
            </p>
          )}
          {months.every(({ occurrenceCount }) => occurrenceCount === 0) && (
            <p className="mt-2 text-small text-muted-foreground">
              No payments are scheduled in this period.
            </p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Estimates use current subscriptions, prices, and saved exchange
            rates.
          </p>
          <details className="mt-3 rounded-md border px-3">
            <summary className="min-h-11 cursor-pointer rounded py-3 text-small font-medium">
              View projection data
            </summary>
            <ReportTable
              label="Scheduled monthly spending"
              headings={[
                "Month",
                "Scheduled payments",
                "Scheduled total",
                "Unconverted amounts",
              ]}
              numericColumns={[1, 2, 3]}
              rows={months.map(
                ({ month, occurrenceCount, total, partial }) => ({
                  id: month,
                  cells: [
                    <>
                      {monthName(month)}
                      {partial && (
                        <span className="block text-xs font-normal text-muted-foreground">
                          From today
                        </span>
                      )}
                    </>,
                    <span className="tabular-nums">{occurrenceCount}</span>,
                    <TotalCell total={total} />,
                    total.unconverted.length ? (
                      total.unconverted.map(({ currency, amountMinor }) => {
                        const { price, currencyLabel } = formatPriceParts(
                          amountMinor,
                          currency,
                        )
                        return (
                          <span className="block tabular-nums" key={currency}>
                            {price}
                            {currencyLabel && ` (${currencyLabel})`}
                          </span>
                        )
                      })
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    ),
                  ],
                }),
              )}
            />
          </details>
        </>
      )}
    </SpendingPanel>
  )
}

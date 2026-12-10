import { CalendarRange } from "lucide-react"
import { lazy, useId, useState } from "react"
import { EmptyState } from "@/components/empty-state"
import type { CurrencyCode } from "@/domain/currencies"
import type { getScheduledSpendingProjection } from "@/domain/spending"
import { ChartFrame } from "@/features/spending/chart-frame"
import { ReportTable } from "@/features/spending/report-table"
import {
  type ProjectionWindow,
  ExchangeRateLink,
  SpendingPanel,
  spendingTextLink,
  TotalCell,
  WindowControls,
} from "@/features/spending/spending-ui"
import {
  formatBillingDate,
  formatPriceParts,
} from "@/features/subscriptions/subscription-model"
import { cn } from "@/lib/utils"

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
const chartWidths = {
  "3": "min-w-[12rem]",
  "6": "min-w-[16rem]",
  "12": "min-w-[35rem]",
} as const

const monthFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})
export function monthName(month: string) {
  return monthFormatter.format(new Date(month + "-01T00:00:00Z"))
}
const shortBillingDate = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
})
const monthOnly = new Intl.DateTimeFormat("en", {
  month: "long",
  timeZone: "UTC",
})

export function ScheduledProjection({
  months,
  period,
  onPeriodChange,
  currency,
  activeCount,
  hasSubscriptions,
}: {
  months: ReturnType<typeof getScheduledSpendingProjection>
  period: ProjectionPeriod
  onPeriodChange: (value: ProjectionPeriod) => void
  currency: CurrencyCode
  activeCount: number
  hasSubscriptions: boolean
}) {
  const [dataVisible, setDataVisible] = useState(false)
  const dataId = useId()
  const missing = [
    ...new Set(
      months.flatMap(({ total }) =>
        total.unconverted.map(({ currency }) => currency),
      ),
    ),
  ].sort()
  const first = months[0]
  const last = months.at(-1)
  const hasProjection = activeCount > 0 && first && last
  const hasUnavailable = months.some(({ total }) => total.amountMinor === null)
  const hasPartial = months.some(
    ({ total }) => total.amountMinor !== null && !total.complete,
  )

  return (
    <SpendingPanel
      title="Scheduled spending"
      description={
        hasProjection
          ? `${formatBillingDate(first.start)} to ${formatBillingDate(last.end)}`
          : undefined
      }
      variant="surface"
      className="px-3 py-3.5 sm:p-(--panel-spacing)"
      headerClassName="items-center"
      controls={
        <WindowControls
          className="w-full sm:w-auto"
          label="Projection period"
          value={period}
          options={periods}
          onChange={onPeriodChange}
        />
      }
    >
      {!hasProjection ? (
        <EmptyState
          icon={CalendarRange}
          headingLevel={3}
          title={
            activeCount > 0
              ? "No scheduled spending yet"
              : hasSubscriptions
                ? "No active subscriptions to analyze"
                : "No subscriptions to analyze"
          }
          description={
            activeCount > 0
              ? "Active subscriptions will appear in the months when they are scheduled to bill."
              : hasSubscriptions
                ? "Reactivate a subscription to include it in the analysis."
                : "Add a subscription to build your recurring spending analysis."
          }
        />
      ) : (
        <>
          <div
            className="min-w-0 overflow-x-auto rounded-sm focus-visible:outline-offset-[-3px]"
            role="region"
            aria-label={`Scrollable ${period}-month projection`}
            tabIndex={0}
          >
            <div className={cn("h-52 sm:h-66 lg:h-70", chartWidths[period])}>
              <ChartFrame>
                <ProjectionBars
                  currency={currency}
                  data={months.map(({ month, total, partial }) => ({
                    id: month,
                    label: monthName(month) + (partial ? " (from today)" : ""),
                    amountMinor: total.amountMinor,
                    incomplete: !total.complete,
                    partialStart: partial,
                  }))}
                />
              </ChartFrame>
            </div>
          </div>
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 text-caption">
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-xs bg-chart-1"
                />
                {missing.length > 0
                  ? "Known scheduled subtotal"
                  : "Scheduled total"}{" "}
                ({currency})
              </span>
              {hasUnavailable && (
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="text-warning">
                    ×
                  </span>{" "}
                  Unavailable
                </span>
              )}
            </div>
            <button
              type="button"
              aria-controls={dataId}
              aria-expanded={dataVisible}
              className={spendingTextLink + " ml-auto min-h-10"}
              onClick={() => setDataVisible((visible) => !visible)}
            >
              {dataVisible ? "Hide data table" : "View data table"}
            </button>
          </div>
          {(first.partial || missing.length > 0) && (
            <p className="text-caption wrap-anywhere text-warning">
              {first.partial && (
                <>
                  * {monthOnly.format(new Date(first.start + "T00:00:00Z"))}{" "}
                  starts on{" "}
                  <time dateTime={first.start}>
                    {shortBillingDate.format(
                      new Date(first.start + "T00:00:00Z"),
                    )}
                  </time>
                  .{" "}
                </>
              )}
              {missing.length > 0 && (
                <>
                  {hasPartial && "† "}
                  Missing exchange rates for {missing.join(", ")} payments.{" "}
                  <ExchangeRateLink currencies={missing} />
                </>
              )}
            </p>
          )}
          {months.every(({ occurrenceCount }) => occurrenceCount === 0) && (
            <p className="mt-2 text-small text-muted-foreground">
              No payments are scheduled in this period.
            </p>
          )}
          <div id={dataId} hidden={!dataVisible} className="mt-3 border-t pt-2">
            <p className="text-caption text-muted-foreground">
              Estimates use current subscriptions, prices, and saved exchange
              rates.
            </p>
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
          </div>
        </>
      )}
    </SpendingPanel>
  )
}

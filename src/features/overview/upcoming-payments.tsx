import { CalendarClock } from "lucide-react"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/empty-state"
import type {
  ApplicationSettings,
  Category,
  Subscription,
} from "@/domain/schemas"
import { convertMoney, formatMinorUnits } from "@/domain/money"
import type { getUpcomingSpending } from "@/domain/spending"
import {
  formatUnconvertedAmounts,
  SpendingPanel,
  TotalCell,
  WindowControls,
} from "@/features/spending/spending-ui"
import { ServiceIcon } from "@/features/subscriptions/subscription-list"
import {
  formatBillingDate,
  formatPriceParts,
  frequencyLabels,
} from "@/features/subscriptions/subscription-model"

export const upcomingWindows = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
] as const
export type UpcomingWindow = (typeof upcomingWindows)[number]["value"]
const pageSize = 5
const relativeDate = new Intl.RelativeTimeFormat("en", { numeric: "auto" })
export const overviewDateFormatter = new Intl.DateTimeFormat("en", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
})
const shortDateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
})

export function UpcomingPayments({
  today,
  window,
  onWindowChange,
  records,
  categories,
  settings,
  upcoming,
}: {
  today: string
  window: UpcomingWindow
  onWindowChange: (value: UpcomingWindow) => void
  records: ReadonlyMap<string, Readonly<Subscription>>
  categories: ReadonlyMap<string, Readonly<Category>>
  settings: ApplicationSettings
  upcoming: ReturnType<typeof getUpcomingSpending>
}) {
  const [limit, setLimit] = useState(pageSize)
  const groupId = useId()
  const { total, occurrences } = upcoming
  const count = occurrences.length
  const dateGroups = new Map<string, (typeof occurrences)[number][]>()
  for (const occurrence of occurrences.slice(0, limit)) {
    const group = dateGroups.get(occurrence.date)
    if (group) group.push(occurrence)
    else dateGroups.set(occurrence.date, [occurrence])
  }

  return (
    <SpendingPanel
      title="Upcoming payments"
      variant="plain"
      headerClassName="mb-1.5 items-center"
      controls={
        <WindowControls
          label="Upcoming payment window"
          value={window}
          options={upcomingWindows}
          onChange={(value) => {
            setLimit(pageSize)
            onWindowChange(value)
          }}
        />
      }
    >
      <div
        className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-small wrap-anywhere"
        aria-live="polite"
      >
        <span className="text-muted-foreground">
          {count === 1 ? "1 scheduled payment" : count + " scheduled payments"}
        </span>
        <span className="ml-auto text-right font-semibold">
          <TotalCell total={total} />
        </span>
      </div>
      {count === 0 ? (
        <div className="pt-4">
          <EmptyState
            icon={CalendarClock}
            headingLevel={3}
            title="No scheduled payments"
            description={
              "No active subscription bills in the next " + window + " days."
            }
          />
        </div>
      ) : (
        <div className="mt-2.5 grid gap-2.5">
          {[...dateGroups].map(([date, payments]) => {
            const dateId = `${groupId}-${date}`
            const utcDate = new Date(date + "T00:00:00Z")
            const daysFromToday =
              (Date.parse(date) - Date.parse(today)) / 86_400_000
            return (
              <div key={date} role="group" aria-labelledby={dateId}>
                <h3
                  id={dateId}
                  className="border-b pb-1.5 text-caption font-semibold text-muted-foreground"
                >
                  {date === today && "Today "}
                  <time
                    dateTime={date}
                    title={formatBillingDate(date)}
                    className={date === today ? "ml-1 font-normal" : undefined}
                  >
                    {date === today
                      ? shortDateFormatter.format(utcDate)
                      : overviewDateFormatter.format(utcDate)}
                  </time>
                  {date !== today && (
                    <span className="sr-only">
                      {" "}
                      ({relativeDate.format(daysFromToday, "day")})
                    </span>
                  )}
                </h3>
                <ul className="divide-y">
                  {payments.map((payment) => {
                    const record = records.get(payment.subscriptionId)
                    if (!record) return null
                    const category = categories.get(record.categoryId)
                    const { price, currencyLabel } = formatPriceParts(
                      payment.amountMinor,
                      payment.currency,
                    )
                    const alternate =
                      payment.currency === settings.baseCurrency
                        ? null
                        : convertMoney(
                            payment.amountMinor,
                            payment.currency,
                            settings,
                          )
                    return (
                      <li
                        key={payment.subscriptionId}
                        className="grid min-h-13 min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,42%)] items-center gap-2 px-0.5 py-2 text-small"
                      >
                        <div className="flex min-w-0 items-center gap-2.5 wrap-anywhere">
                          <ServiceIcon record={record} category={category} />
                          <div className="min-w-0">
                            <p className="font-semibold">{record.name}</p>
                            <p className="text-caption text-muted-foreground">
                              {category && category.name + " · "}
                              {frequencyLabels[record.billingFrequency]}
                            </p>
                          </div>
                        </div>
                        <div className="text-right wrap-anywhere tabular-nums">
                          <p className="font-semibold">{price}</p>
                          {currencyLabel && (
                            <p className="text-caption text-muted-foreground">
                              {currencyLabel}
                            </p>
                          )}
                          {alternate?.status === "converted" && (
                            <p className="text-caption text-muted-foreground">
                              ≈{" "}
                              {formatMinorUnits(
                                alternate.amountMinor,
                                alternate.currency,
                              )}
                            </p>
                          )}
                          {alternate?.status === "missing-rate" && (
                            <p className="text-caption text-warning">
                              Rate needed
                            </p>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
      )}
      {count > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
          <span className="text-xs text-muted-foreground">
            Showing {Math.min(count, limit)} of {count}
          </span>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() =>
              setLimit(limit >= count ? pageSize : limit + pageSize)
            }
          >
            {limit >= count ? "Show fewer payments" : "Show more payments"}
          </Button>
        </div>
      )}
      {!total.complete && (
        <p className="mt-2 text-caption wrap-anywhere text-warning">
          {formatUnconvertedAmounts(total)} awaiting conversion in this window.
        </p>
      )}
    </SpendingPanel>
  )
}

import { CalendarClock } from "lucide-react"
import { useState } from "react"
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
  ConversionNotice,
  SpendingPanel,
  TotalCell,
  WindowControls,
} from "@/features/spending/spending-ui"
import { ServiceIcon } from "@/features/subscriptions/subscription-list"
import {
  formatBillingDate,
  formatPriceParts,
} from "@/features/subscriptions/subscription-model"

export const upcomingWindows = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
] as const
export type UpcomingWindow = (typeof upcomingWindows)[number]["value"]
const pageSize = 5
const relativeDate = new Intl.RelativeTimeFormat("en", { numeric: "auto" })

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
  const { total, occurrences } = upcoming
  const count = occurrences.length
  return (
    <SpendingPanel
      title="Upcoming payments"
      description="Billing dates from your current schedules."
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
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b pb-3 text-small">
        <span aria-live="polite">
          {count === 1 ? "1 scheduled payment" : count + " scheduled payments"}
        </span>
        <span className="font-medium">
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
        <ul className="min-w-0 divide-y">
          {occurrences.slice(0, limit).map((payment) => {
            const record = records.get(payment.subscriptionId)
            if (!record) return null
            const { price, currencyLabel } = formatPriceParts(
              payment.amountMinor,
              payment.currency,
            )
            const alternate =
              payment.currency === settings.baseCurrency
                ? null
                : convertMoney(payment.amountMinor, payment.currency, settings)
            return (
              <li
                key={payment.subscriptionId + payment.date}
                className="flex min-w-0 items-start gap-3 py-3"
              >
                <ServiceIcon
                  record={record}
                  category={categories.get(record.categoryId)}
                />
                <div className="min-w-0 flex-1 text-small [overflow-wrap:anywhere]">
                  <p className="font-medium">{record.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    <time dateTime={payment.date}>
                      {formatBillingDate(payment.date)}
                    </time>
                    {payment.date === today ? (
                      <span className="ml-1.5 inline-block rounded bg-accent px-1.5 py-0.5 font-medium text-accent-foreground">
                        Due today
                      </span>
                    ) : (
                      <span className="ml-1.5 inline-block">
                        {relativeDate.format(
                          (Date.parse(payment.date) - Date.parse(today)) /
                            86_400_000,
                          "day",
                        )}
                      </span>
                    )}
                  </p>
                </div>
                <div className="max-w-[42%] text-right text-small tabular-nums [overflow-wrap:anywhere]">
                  <p className="font-medium">{price}</p>
                  {(currencyLabel || alternate) && (
                    <p className="text-xs text-muted-foreground">
                      {currencyLabel}
                      {alternate?.status === "converted" && (
                        <span className="block">
                          ≈{" "}
                          {formatMinorUnits(
                            alternate.amountMinor,
                            alternate.currency,
                          )}
                        </span>
                      )}
                      {alternate?.status === "missing-rate" && (
                        <span className="block">Rate unavailable</span>
                      )}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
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
      <ConversionNotice
        total={total}
        title="Scheduled amounts awaiting conversion"
      />
    </SpendingPanel>
  )
}

import { ListOrdered } from "lucide-react"
import { useState } from "react"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { formatMinorUnits } from "@/domain/money"
import type { Category, Subscription } from "@/domain/schemas"
import type { getRecurringSpendingReport } from "@/domain/spending"
import { ReportTable } from "@/features/spending/report-table"
import {
  formatShare,
  SpendingPanel,
  spendingTextLink,
  TotalCell,
} from "@/features/spending/spending-ui"
import { ServiceIcon } from "@/features/subscriptions/subscription-list"
import {
  formatPriceParts,
  frequencyLabels,
} from "@/features/subscriptions/subscription-model"

type Report = ReturnType<typeof getRecurringSpendingReport>

export function FrequencyDistribution({
  groups,
}: {
  groups: Report["frequencies"]
}) {
  return (
    <SpendingPanel title="Billing frequency" variant="plain">
      <dl className="divide-y text-small">
        {groups.map(
          ({ billingFrequency, activeSubscriptionCount, monthly }) => (
            <div
              key={billingFrequency}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,50%)] items-baseline gap-2 py-2 wrap-anywhere"
            >
              <dt>
                {frequencyLabels[billingFrequency]}{" "}
                <span className="ml-1 text-caption text-muted-foreground">
                  {activeSubscriptionCount} active
                </span>
              </dt>
              <dd className="text-right tabular-nums">
                <TotalCell total={monthly} />
              </dd>
            </div>
          ),
        )}
      </dl>
    </SpendingPanel>
  )
}

const rankingPageSize = 5
export function ExpenseRanking({
  ranking,
  records,
  categories,
}: {
  ranking: Report["ranking"]
  records: ReadonlyMap<string, Readonly<Subscription>>
  categories: ReadonlyMap<string, Readonly<Category>>
}) {
  const [limit, setLimit] = useState(rankingPageSize)
  const { entries, unconverted, currency } = ranking
  return (
    <SpendingPanel
      title="Most expensive subscriptions"
      description={
        ranking.complete
          ? "By normalized monthly cost"
          : "By known normalized monthly cost"
      }
      variant="plain"
    >
      {entries.length ? (
        <>
          <ol className="divide-y text-small">
            {entries.slice(0, limit).map((entry) => {
              const record = records.get(entry.subscriptionId)
              if (!record) return null
              return (
                <li
                  className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,43%)] items-center gap-2 py-1.5 wrap-anywhere"
                  key={entry.subscriptionId}
                >
                  <span className="flex min-w-0 items-center gap-2.5 font-semibold">
                    <ServiceIcon
                      record={record}
                      category={categories.get(record.categoryId)}
                      className="size-7 [&>svg]:size-3.5"
                    />
                    <span className="min-w-0">{entry.name}</span>
                  </span>
                  <span className="text-right text-caption tabular-nums">
                    {formatMinorUnits(entry.amountMinor, currency)}
                  </span>
                </li>
              )
            })}
          </ol>
          <details className="group">
            <summary className={spendingTextLink + " min-h-9 text-caption"}>
              <span className="group-open:hidden">View ranking details</span>
              <span className="hidden group-open:inline">
                Hide ranking details
              </span>
            </summary>
            {!ranking.complete && (
              <p className="text-caption text-muted-foreground">
                Shares use the known converted subtotal.
              </p>
            )}
            <ReportTable
              label="Active subscriptions ranked by monthly cost"
              headings={[
                "Rank and service",
                "Original price",
                "Frequency",
                "Monthly estimate",
                "Monthly share",
              ]}
              numericColumns={[1, 3, 4]}
              rows={entries.slice(0, limit).flatMap((entry, index) => {
                const record = records.get(entry.subscriptionId)
                if (!record) return []
                const { price, currencyLabel } = formatPriceParts(
                  record.amountMinor,
                  record.currency,
                )
                return [
                  {
                    id: record.id,
                    cells: [
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="min-w-4 font-normal text-muted-foreground tabular-nums">
                          {index + 1}
                        </span>
                        <ServiceIcon
                          record={record}
                          category={categories.get(record.categoryId)}
                        />
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {record.name}
                        </span>
                      </span>,
                      <span className="tabular-nums">
                        {price}
                        {currencyLabel && (
                          <>
                            {" "}
                            <span className="text-xs text-muted-foreground">
                              {currencyLabel}
                            </span>
                          </>
                        )}
                      </span>,
                      frequencyLabels[record.billingFrequency],
                      <span className="tabular-nums">
                        {formatMinorUnits(entry.amountMinor, currency)}
                      </span>,
                      <span className="tabular-nums">
                        {formatShare(entry.shareTenths)}
                      </span>,
                    ],
                  },
                ]
              })}
            />
          </details>
          {entries.length > rankingPageSize && (
            <div className="mt-3 flex flex-wrap items-center gap-3 border-t pt-3">
              <Button
                variant="outline"
                className="min-h-11"
                onClick={() =>
                  setLimit(
                    limit >= entries.length
                      ? rankingPageSize
                      : limit + rankingPageSize,
                  )
                }
              >
                {limit >= entries.length
                  ? "Show fewer subscriptions"
                  : "Show more subscriptions"}
              </Button>
              <span className="text-xs text-muted-foreground">
                Showing {Math.min(limit, entries.length)} of {entries.length}
              </span>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          icon={ListOrdered}
          headingLevel={3}
          title={
            unconverted.length > 0
              ? "Ranking unavailable"
              : "No active subscriptions to rank"
          }
          description={
            unconverted.length > 0
              ? "Missing rates prevent a common-currency comparison."
              : "Active subscriptions will appear here by monthly cost."
          }
        />
      )}
      {unconverted.length > 0 && (
        <div className="mt-3 border-t pt-3">
          <h3 className="text-small font-semibold">Awaiting exchange rates</h3>
          <ul className="mt-1 divide-y text-small">
            {unconverted.map(({ subscriptionId, currency }) => {
              const record = records.get(subscriptionId)
              if (!record) return null
              return (
                <li
                  key={subscriptionId}
                  className="grid min-w-0 grid-cols-2 gap-3 py-2 [overflow-wrap:anywhere]"
                >
                  <span>
                    {record.name}
                    <span className="block text-xs text-muted-foreground">
                      {currency} rate unavailable
                    </span>
                  </span>
                  <span className="text-right tabular-nums">
                    <span>
                      {formatMinorUnits(record.amountMinor, currency)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {frequencyLabels[record.billingFrequency]}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </SpendingPanel>
  )
}

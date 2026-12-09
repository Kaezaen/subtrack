import { ListOrdered, PieChart } from "lucide-react"
import { useState } from "react"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { formatMinorUnits } from "@/domain/money"
import type { Category, Subscription } from "@/domain/schemas"
import type { getRecurringSpendingReport } from "@/domain/spending"
import { categorySpendingRows } from "@/features/spending/category-breakdown"
import { ReportTable } from "@/features/spending/report-table"
import {
  formatShare,
  SpendingPanel,
  TotalCell,
} from "@/features/spending/spending-ui"
import { ServiceIcon } from "@/features/subscriptions/subscription-list"
import {
  formatPriceParts,
  frequencyLabels,
} from "@/features/subscriptions/subscription-model"

type Report = ReturnType<typeof getRecurringSpendingReport>

function ComparisonBar({
  proportion,
  color = "var(--primary)",
}: {
  proportion: number
  color?: string
}) {
  return (
    <span
      aria-hidden="true"
      className="mt-2 block h-1.5 max-w-36 overflow-hidden rounded-full bg-muted"
    >
      <span
        className="block h-full rounded-full"
        style={{ width: proportion * 100 + "%", backgroundColor: color }}
      />
    </span>
  )
}

export function CategoryAnalytics({
  report,
  categories,
}: {
  report: Report
  categories: readonly Readonly<Category>[]
}) {
  const rows = categorySpendingRows(report.categories, categories)
  return (
    <SpendingPanel
      title="Spending by category"
      description={
        report.summary.monthly.complete
          ? "Recurring estimates and share of monthly spending."
          : "Shares are based on the known converted monthly subtotal."
      }
    >
      {rows.length > 0 ? (
        <ReportTable
          label="Recurring spending by category"
          headings={[
            "Category",
            "Active",
            "Monthly estimate",
            "Annual projection",
            "Monthly share",
          ]}
          numericColumns={[1, 2, 3, 4]}
          rows={rows.map((row) => ({
            id: row.categoryId,
            cells: [
              <>
                {row.name}
                {row.shareTenths !== null &&
                  row.monthly.amountMinor !== null && (
                    <ComparisonBar
                      proportion={row.shareTenths / 1000}
                      color={row.color}
                    />
                  )}
                {!row.monthly.complete && (
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    Missing{" "}
                    {row.monthly.unconverted
                      .map(({ currency }) => currency)
                      .join(", ")}{" "}
                    rates
                  </span>
                )}
              </>,
              <span className="tabular-nums">
                {row.activeSubscriptionCount}
              </span>,
              <TotalCell total={row.monthly} />,
              <TotalCell total={row.annual} />,
              <span className="tabular-nums">
                {formatShare(
                  row.monthly.amountMinor === null ? null : row.shareTenths,
                )}
              </span>,
            ],
          }))}
        />
      ) : (
        <EmptyState
          icon={PieChart}
          headingLevel={3}
          title="No category spending yet"
          description="Add or reactivate subscriptions to compare their categories."
        />
      )}
    </SpendingPanel>
  )
}

export function FrequencyDistribution({
  groups,
}: {
  groups: Report["frequencies"]
}) {
  const maxCount = Math.max(
    1,
    ...groups.map(({ activeSubscriptionCount }) => activeSubscriptionCount),
  )
  return (
    <SpendingPanel
      title="Billing frequency"
      description="Bar length shows the number of active subscriptions."
    >
      <ReportTable
        label="Active subscription count and monthly cost by billing frequency"
        headings={["Frequency", "Active subscriptions", "Monthly estimate"]}
        numericColumns={[1, 2]}
        rows={groups.map(
          ({ billingFrequency, activeSubscriptionCount, monthly }) => ({
            id: billingFrequency,
            cells: [
              <>
                {frequencyLabels[billingFrequency]}
                <ComparisonBar
                  proportion={activeSubscriptionCount / maxCount}
                />
              </>,
              <span className="tabular-nums">{activeSubscriptionCount}</span>,
              <TotalCell total={monthly} />,
            ],
          }),
        )}
      />
    </SpendingPanel>
  )
}

export function ExpenseRanking({
  ranking,
  records,
  categories,
}: {
  ranking: Report["ranking"]
  records: ReadonlyMap<string, Readonly<Subscription>>
  categories: ReadonlyMap<string, Readonly<Category>>
}) {
  const [limit, setLimit] = useState(10)
  const { entries, unconverted, currency } = ranking
  return (
    <SpendingPanel
      title="Most expensive subscriptions"
      description={
        "Ranked by normalized monthly cost in " +
        currency +
        (ranking.complete ? "." : ". Shares use the known converted subtotal.")
      }
    >
      {entries.length ? (
        <>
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
          {entries.length > 10 && (
            <div className="mt-3 flex flex-wrap items-center gap-3 border-t pt-3">
              <Button
                variant="outline"
                className="min-h-11"
                onClick={() =>
                  setLimit(limit >= entries.length ? 10 : limit + 10)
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

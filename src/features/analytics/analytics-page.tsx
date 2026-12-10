import { ArrowRight } from "lucide-react"
import { useMemo, useState } from "react"
import { Link } from "react-router"
import { useStore } from "zustand"
import { navigation } from "@/app/navigation"
import { PageHeader } from "@/components/page-header"
import { getUpcomingPayments } from "@/domain/billing"
import { formatMinorUnits } from "@/domain/money"
import {
  getRecurringSpendingReport,
  getScheduledSpendingProjection,
  getSpendingInsights,
} from "@/domain/spending"
import { CategoryBreakdown } from "@/features/spending/category-breakdown"
import {
  FinancialSummary,
  SpendingDataUnavailable,
  SpendingPanel,
  spendingTextLink,
  TotalCell,
} from "@/features/spending/spending-ui"
import { useBillingDay } from "@/features/spending/use-billing-day"
import { domainStore } from "@/state/browser-domain-store"
import { selectSpendingDataUnavailable } from "@/state/domain-selectors"
import type { DomainStore } from "@/state/domain-store"
import { ExpenseRanking, FrequencyDistribution } from "./analytics-breakdowns"
import {
  monthName,
  projectionMonths,
  type ProjectionPeriod,
  ScheduledProjection,
} from "./scheduled-projection"

export function AnalyticsPage({
  store = domainStore,
  referenceDate,
}: {
  store?: DomainStore
  referenceDate?: string
}) {
  const { subscriptions, categories, settings } = useStore(
    store,
    (state) => state.data,
  )
  const currentDay = useBillingDay()
  const spendingUnavailable = useStore(store, selectSpendingDataUnavailable)
  const today = referenceDate ?? currentDay
  const [period, setPeriod] = useState<ProjectionPeriod>("6")
  const report = useMemo(
    () => getRecurringSpendingReport(subscriptions, settings),
    [subscriptions, settings],
  )
  const projection = useMemo(
    () =>
      getScheduledSpendingProjection(
        subscriptions,
        today,
        projectionMonths[period],
        settings,
      ),
    [subscriptions, settings, today, period],
  )
  const countNextThirty = useMemo(
    () => getUpcomingPayments(subscriptions, today, 30).length,
    [subscriptions, today],
  )
  const records = useMemo(
    () => new Map(subscriptions.map((record) => [record.id, record])),
    [subscriptions],
  )
  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  )
  const { largestCategoryId, largestSubscriptionId, peakMonth } =
    getSpendingInsights(report, projection)
  const highestCategory = report.categories.find(
    (group) => group.categoryId === largestCategoryId,
  )
  const highestSubscription = report.ranking.entries.find(
    (entry) => entry.subscriptionId === largestSubscriptionId,
  )
  const busiestMonth = projection.find(({ month }) => month === peakMonth)

  return (
    <>
      <PageHeader title={navigation.analytics.title} />
      {spendingUnavailable ? (
        <SpendingDataUnavailable />
      ) : (
        <>
          <ScheduledProjection
            months={projection}
            period={period}
            onPeriodChange={setPeriod}
            currency={settings.baseCurrency}
            activeCount={report.summary.activeSubscriptionCount}
            hasSubscriptions={subscriptions.length > 0}
          />
          {report.summary.activeSubscriptionCount > 0 && (
            <div className="grid min-w-0 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.21fr)] lg:gap-8">
              <CategoryBreakdown
                groups={report.categories}
                categories={categories}
                monthly={report.summary.monthly}
                annual={report.summary.annual}
              />
              <ExpenseRanking
                ranking={report.ranking}
                records={records}
                categories={categoryById}
              />
              <FrequencyDistribution groups={report.frequencies} />
              <SpendingPanel title="Spending insights" variant="plain">
                <dl className="divide-y text-small">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 py-2.5">
                    <dt className="text-muted-foreground">
                      Scheduled payments in the next 30 days
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {countNextThirty.toLocaleString("en")}
                    </dd>
                  </div>
                  {highestCategory && (
                    <div className="py-2.5 [overflow-wrap:anywhere]">
                      <dt className="text-muted-foreground">
                        Largest monthly category
                      </dt>
                      <dd className="mt-0.5 font-medium">
                        {categoryById.get(highestCategory.categoryId)?.name}{" "}
                        <span className="font-normal tabular-nums text-muted-foreground">
                          · <TotalCell total={highestCategory.monthly} />
                        </span>
                      </dd>
                    </div>
                  )}
                  {highestSubscription && (
                    <div className="py-2.5 [overflow-wrap:anywhere]">
                      <dt className="text-muted-foreground">
                        Highest monthly subscription cost
                      </dt>
                      <dd className="mt-0.5 font-medium">
                        {highestSubscription.name}{" "}
                        <span className="font-normal tabular-nums text-muted-foreground">
                          ·{" "}
                          {formatMinorUnits(
                            highestSubscription.amountMinor,
                            settings.baseCurrency,
                          )}
                        </span>
                      </dd>
                    </div>
                  )}
                  {busiestMonth && (
                    <div className="py-2.5 [overflow-wrap:anywhere]">
                      <dt className="text-muted-foreground">
                        Highest scheduled month in this projection
                      </dt>
                      <dd className="mt-0.5 font-medium">
                        {monthName(busiestMonth.month)}{" "}
                        <span className="font-normal tabular-nums text-muted-foreground">
                          · <TotalCell total={busiestMonth.total} />
                        </span>
                      </dd>
                    </div>
                  )}
                  {report.ranking.unconverted.length > 0 && (
                    <div className="py-2.5">
                      <dt className="text-muted-foreground">
                        Currency coverage
                      </dt>
                      <dd className="mt-0.5 font-medium">
                        {report.ranking.unconverted.length === 1
                          ? "1 active subscription needs an exchange rate"
                          : report.ranking.unconverted.length +
                            " active subscriptions need exchange rates"}
                      </dd>
                    </div>
                  )}
                </dl>
              </SpendingPanel>
            </div>
          )}
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-2 border-t pt-2">
            {report.summary.activeSubscriptionCount > 0 && (
              <details className="group max-w-full">
                <summary className={spendingTextLink + " min-h-11 text-small"}>
                  <span className="group-open:hidden">
                    View recurring estimates
                  </span>
                  <span className="hidden group-open:inline">
                    Hide recurring estimates
                  </span>
                </summary>
                <div className="pt-2">
                  <FinancialSummary summary={report.summary} />
                </div>
              </details>
            )}
            <Link
              className={spendingTextLink + " min-h-11 text-small"}
              to={navigation.subscriptions.path}
            >
              Manage subscriptions <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </>
      )}
    </>
  )
}

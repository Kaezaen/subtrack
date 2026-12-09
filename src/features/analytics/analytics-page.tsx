import { ArrowRight, ChartNoAxesColumnIncreasing } from "lucide-react"
import { useMemo, useState } from "react"
import { Link } from "react-router"
import { useStore } from "zustand"
import { navigation } from "@/app/navigation"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { getUpcomingPayments } from "@/domain/billing"
import { formatMinorUnits } from "@/domain/money"
import {
  getRecurringSpendingReport,
  getScheduledSpendingProjection,
  getSpendingInsights,
} from "@/domain/spending"
import {
  FinancialSummary,
  formatTotal,
  SpendingDataUnavailable,
  SpendingPanel,
} from "@/features/spending/spending-ui"
import { useBillingDay } from "@/features/spending/use-billing-day"
import { domainStore } from "@/state/browser-domain-store"
import { selectSpendingDataUnavailable } from "@/state/domain-selectors"
import type { DomainStore } from "@/state/domain-store"
import {
  CategoryAnalytics,
  ExpenseRanking,
  FrequencyDistribution,
} from "./analytics-breakdowns"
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
      <PageHeader
        title={navigation.analytics.title}
        description="Examine recurring commitments and the costs scheduled ahead."
        actions={
          <Button asChild variant="outline" className="min-h-11">
            <Link to={navigation.subscriptions.path}>
              Manage subscriptions{" "}
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Link>
          </Button>
        }
      />
      {spendingUnavailable ? (
        <SpendingDataUnavailable />
      ) : (
        <>
          {report.summary.activeSubscriptionCount === 0 ? (
            <div className="rounded-lg border bg-card p-(--panel-spacing) text-card-foreground">
              <EmptyState
                icon={ChartNoAxesColumnIncreasing}
                title={
                  subscriptions.length === 0
                    ? "No subscriptions to analyze"
                    : "No active subscriptions to analyze"
                }
                description={
                  subscriptions.length === 0
                    ? "Add a subscription to build your recurring spending analysis."
                    : "Reactivate a subscription to include it in the analysis."
                }
              />
            </div>
          ) : null}
          <FinancialSummary summary={report.summary} />
          <ScheduledProjection
            months={projection}
            period={period}
            onPeriodChange={setPeriod}
            currency={settings.baseCurrency}
            activeCount={report.summary.activeSubscriptionCount}
          />
          <CategoryAnalytics report={report} categories={categories} />
          <div className="grid items-start gap-(--panel-gap) xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <FrequencyDistribution groups={report.frequencies} />
            <SpendingPanel title="Spending insights">
              {report.summary.activeSubscriptionCount === 0 ? (
                <p className="text-small text-muted-foreground">
                  Insights appear when you have active subscriptions.
                </p>
              ) : (
                <dl className="divide-y border-t text-small">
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
                          · {formatTotal(highestCategory.monthly)}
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
                          · {formatTotal(busiestMonth.total)}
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
              )}
            </SpendingPanel>
          </div>
          <ExpenseRanking
            ranking={report.ranking}
            records={records}
            categories={categoryById}
          />
        </>
      )}
    </>
  )
}

import { ArrowRight, ListChecks, Plus } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { Link } from "react-router"
import { useStore } from "zustand"
import { navigation } from "@/app/navigation"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { getNextBillingDate } from "@/domain/billing"
import type { SubscriptionCreateInput } from "@/domain/schemas"
import {
  getRecurringSpendingReport,
  getUpcomingSpending,
} from "@/domain/spending"
import { CategoryBreakdown } from "@/features/spending/category-breakdown"
import {
  FinancialSummary,
  SpendingDataUnavailable,
  SpendingPanel,
  spendingTextLink,
} from "@/features/spending/spending-ui"
import { useBillingDay } from "@/features/spending/use-billing-day"
import {
  type Feedback,
  SubscriptionFeedback,
} from "@/features/subscriptions/subscription-controls"
import { SubscriptionForm } from "@/features/subscriptions/subscription-form"
import { ServiceIcon } from "@/features/subscriptions/subscription-list"
import {
  formatBillingDate,
  formatPriceParts,
  frequencyLabels,
} from "@/features/subscriptions/subscription-model"
import { domainStore } from "@/state/browser-domain-store"
import { selectSpendingDataUnavailable } from "@/state/domain-selectors"
import type { DomainStore } from "@/state/domain-store"
import {
  overviewDateFormatter,
  UpcomingPayments,
  type UpcomingWindow,
} from "./upcoming-payments"

export function OverviewPage({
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
  const billingDay = useBillingDay()
  const spendingUnavailable = useStore(store, selectSpendingDataUnavailable)
  const today = referenceDate ?? billingDay
  const [upcomingWindow, setUpcomingWindow] = useState<UpcomingWindow>("7")
  const [addOpen, setAddOpen] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const report = useMemo(
    () => getRecurringSpendingReport(subscriptions, settings),
    [subscriptions, settings],
  )
  const upcoming = useMemo(
    () =>
      getUpcomingSpending(
        subscriptions,
        today,
        upcomingWindow === "7" ? 7 : 30,
        settings,
      ),
    [settings, subscriptions, today, upcomingWindow],
  )
  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  )
  const recordsById = useMemo(
    () => new Map(subscriptions.map((record) => [record.id, record])),
    [subscriptions],
  )
  const activePreview = useMemo(
    () =>
      subscriptions
        .filter((record) => record.status === "active")
        .map((record) => ({ record, next: getNextBillingDate(record, today) }))
        .sort(
          (a, b) =>
            (a.next ?? "~").localeCompare(b.next ?? "~") ||
            a.record.id.localeCompare(b.record.id),
        )
        .slice(0, 5),
    [subscriptions, today],
  )

  async function addSubscription(input: SubscriptionCreateInput) {
    const result = await store.getState().addSubscription(input)
    if (!result.ok) return result.message
    setFeedback({
      message: result.saved
        ? "Subscription added."
        : "Subscription added for this session only.",
    })
    setAddOpen(false)
  }

  return (
    <>
      <PageHeader
        title={navigation.overview.title}
        supportingInformation={
          <time dateTime={today}>
            {overviewDateFormatter.format(new Date(today + "T00:00:00Z"))}
          </time>
        }
        actions={
          <Button
            ref={addButton}
            className="min-h-11 px-2.5 text-xs sm:px-4 sm:text-sm"
            onClick={() => {
              setFeedback(null)
              setAddOpen(true)
            }}
          >
            <Plus aria-hidden="true" data-icon="inline-start" />
            Add subscription
          </Button>
        }
      />
      <SubscriptionFeedback feedback={feedback} />
      {spendingUnavailable ? (
        <SpendingDataUnavailable />
      ) : (
        <div className="grid min-w-0 items-start gap-7 lg:grid-cols-[minmax(0,1.52fr)_minmax(0,1fr)] lg:gap-8">
          <div className="grid min-w-0 gap-6 lg:gap-7">
            <FinancialSummary summary={report.summary} />
            {subscriptions.length > 0 && (
              <UpcomingPayments
                today={today}
                window={upcomingWindow}
                onWindowChange={setUpcomingWindow}
                records={recordsById}
                categories={categoryById}
                settings={settings}
                upcoming={upcoming}
              />
            )}
          </div>
          <div className="grid min-w-0 gap-6 lg:gap-7">
            {report.summary.activeSubscriptionCount > 0 && (
              <CategoryBreakdown
                groups={report.categories}
                categories={categories}
                monthly={report.summary.monthly}
                annual={report.summary.annual}
                variant="surface"
              />
            )}
            <SpendingPanel
              title="Subscriptions"
              variant="plain"
              headerClassName="items-center"
              controls={
                <Link
                  className={spendingTextLink + " min-h-9 text-caption"}
                  to={navigation.subscriptions.path}
                  aria-label="View all subscriptions"
                >
                  View all <ArrowRight size={12} aria-hidden="true" />
                </Link>
              }
            >
              {activePreview.length === 0 ? (
                <EmptyState
                  icon={ListChecks}
                  headingLevel={3}
                  title={
                    subscriptions.length === 0
                      ? "No subscriptions yet"
                      : "No active subscriptions"
                  }
                  description={
                    subscriptions.length === 0
                      ? "Add a service to see its recurring cost and next billing date."
                      : "Reactivate a subscription to include it in upcoming payments and recurring estimates."
                  }
                />
              ) : (
                <>
                  <ul
                    aria-label="Active subscriptions by next billing date"
                    className="min-w-0 divide-y"
                  >
                    {activePreview.map(({ record, next }) => {
                      const category = categoryById.get(record.categoryId)
                      const { price, currencyLabel } = formatPriceParts(
                        record.amountMinor,
                        record.currency,
                      )
                      return (
                        <li
                          key={record.id}
                          className="grid min-w-0 grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-center gap-2.5 py-2 text-small"
                        >
                          <div className="flex min-w-0 items-center gap-3 [overflow-wrap:anywhere]">
                            <ServiceIcon record={record} category={category} />
                            <div className="min-w-0">
                              <p className="font-semibold">{record.name}</p>
                              <p className="text-caption text-muted-foreground">
                                {category && category.name + " · "}
                                {frequencyLabels[record.billingFrequency]}
                              </p>
                              <p className="text-caption text-muted-foreground">
                                {next ? (
                                  <>
                                    Next billing{" "}
                                    <time dateTime={next}>
                                      {formatBillingDate(next)}
                                    </time>
                                  </>
                                ) : (
                                  "No upcoming date"
                                )}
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
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                  {report.summary.activeSubscriptionCount >
                    activePreview.length && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Showing {activePreview.length} of{" "}
                      {report.summary.activeSubscriptionCount} active
                      subscriptions.
                    </p>
                  )}
                </>
              )}
            </SpendingPanel>
          </div>
        </div>
      )}
      {addOpen && (
        <SubscriptionForm
          baseCurrency={settings.baseCurrency}
          categories={categories}
          today={today}
          onClose={() => setAddOpen(false)}
          onSave={addSubscription}
          onRestoreFocus={() =>
            requestAnimationFrame(() => addButton.current?.focus())
          }
        />
      )}
    </>
  )
}

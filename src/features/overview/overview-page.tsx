import { ArrowRight, ListChecks, Plus } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { Link } from "react-router"
import { useStore } from "zustand"
import { navigation } from "@/app/navigation"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { getNextBillingDate } from "@/domain/billing"
import { formatMinorUnits } from "@/domain/money"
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
  frequencyLabels,
} from "@/features/subscriptions/subscription-model"
import { domainStore } from "@/state/browser-domain-store"
import { selectSpendingDataUnavailable } from "@/state/domain-selectors"
import type { DomainStore } from "@/state/domain-store"
import { UpcomingPayments, type UpcomingWindow } from "./upcoming-payments"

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
  const nextSeven = useMemo(
    () => getUpcomingSpending(subscriptions, today, 7, settings),
    [subscriptions, settings, today],
  )
  const upcoming = useMemo(
    () =>
      upcomingWindow === "7"
        ? nextSeven
        : getUpcomingSpending(subscriptions, today, 30, settings),
    [nextSeven, settings, subscriptions, today, upcomingWindow],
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
        description="Your recurring costs and upcoming payments at a glance."
        actions={
          <Button
            ref={addButton}
            className="min-h-11"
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
        <>
          <FinancialSummary
            summary={report.summary}
            upcoming={{
              total: nextSeven.total,
              count: nextSeven.occurrences.length,
            }}
          />
          <div className="grid items-start gap-(--panel-gap) xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <CategoryBreakdown
              groups={report.categories}
              categories={categories}
              monthly={report.summary.monthly}
              annual={report.summary.annual}
            />
            <UpcomingPayments
              today={today}
              window={upcomingWindow}
              onWindowChange={setUpcomingWindow}
              records={recordsById}
              categories={categoryById}
              settings={settings}
              upcoming={upcoming}
            />
          </div>
          <SpendingPanel
            title="Active subscription overview"
            controls={
              <Button asChild variant="outline" className="min-h-11">
                <Link to={navigation.subscriptions.path}>
                  Manage subscriptions{" "}
                  <ArrowRight aria-hidden="true" data-icon="inline-end" />
                </Link>
              </Button>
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
                  className="divide-y border-y"
                >
                  {activePreview.map(({ record, next }) => {
                    const category = categoryById.get(record.categoryId)
                    return (
                      <li
                        key={record.id}
                        className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-center gap-3 py-3 text-small sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]"
                      >
                        <div className="flex min-w-0 items-center gap-3 [overflow-wrap:anywhere]">
                          <ServiceIcon record={record} category={category} />
                          <div className="min-w-0">
                            <p className="font-medium">{record.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {category?.name}
                            </p>
                          </div>
                        </div>
                        <div className="text-right tabular-nums [overflow-wrap:anywhere]">
                          <p className="font-medium">
                            {formatMinorUnits(
                              record.amountMinor,
                              record.currency,
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {record.currency} ·{" "}
                            {frequencyLabels[record.billingFrequency]}
                          </p>
                        </div>
                        <p className="col-span-2 pl-[3.25rem] text-xs text-muted-foreground sm:col-span-1 sm:pl-0 sm:text-right">
                          {next ? (
                            <>
                              Next billing{" "}
                              <time
                                className="whitespace-nowrap"
                                dateTime={next}
                              >
                                {formatBillingDate(next)}
                              </time>
                            </>
                          ) : (
                            "No upcoming date"
                          )}
                        </p>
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
        </>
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

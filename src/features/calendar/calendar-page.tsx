import { cn } from "cn"
import { CalendarClock } from "lucide-react"
import { useId, useMemo, useRef, useState } from "react"
import { Link } from "react-router"
import { useStore } from "zustand"
import { navigation } from "@/app/navigation"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import type { BillingOccurrence } from "@/domain/billing"
import { getCalendarMonth, getCalendarOccurrences } from "@/domain/calendar"
import { convertMoney, formatMinorUnits } from "@/domain/money"
import {
  type ApplicationSettings,
  type Category,
  defaultWeekStart,
  type Subscription,
} from "@/domain/schemas"
import {
  getUpcomingSpending,
  type SpendingTotal,
  totalScheduledPayments,
} from "@/domain/spending"
import {
  formatUnconvertedAmounts,
  SpendingDataUnavailable,
  SpendingPanel,
  TotalCell,
} from "@/features/spending/spending-ui"
import { useBillingDay } from "@/features/spending/use-billing-day"
import { settingsSections } from "@/features/settings/settings-sections"
import { SubscriptionDetails } from "@/features/subscriptions/subscription-details"
import { ServiceIcon } from "@/features/subscriptions/subscription-list"
import {
  formatBillingDate,
  formatPriceParts,
  frequencyLabels,
} from "@/features/subscriptions/subscription-model"
import { domainStore } from "@/state/browser-domain-store"
import { selectSpendingDataUnavailable } from "@/state/domain-selectors"
import type { DomainStore } from "@/state/domain-store"
import { calendarDayLabel, CalendarGrid } from "./calendar-grid"

function OccurrenceList({
  occurrences,
  records,
  categories,
  settings,
  onOpen,
  wide,
}: {
  occurrences: readonly BillingOccurrence[]
  records: ReadonlyMap<string, Readonly<Subscription>>
  categories: ReadonlyMap<string, Readonly<Category>>
  settings: ApplicationSettings
  onOpen: (id: string, trigger: HTMLElement) => void
  wide?: boolean
}) {
  const rowId = useId()

  return (
    <ul
      className={cn(
        "min-w-0 divide-y",
        wide && "grid gap-x-6 sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-3",
      )}
    >
      {occurrences.map((occurrence) => {
        const record = records.get(occurrence.subscriptionId)
        if (!record) return null
        const category = categories.get(record.categoryId)
        const { amountMinor, currency, date } = occurrence
        const occurrenceId = `${rowId}-${record.id}-${date}`
        const { price, currencyLabel } = formatPriceParts(amountMinor, currency)
        const converted =
          currency === settings.baseCurrency
            ? null
            : convertMoney(amountMinor, currency, settings)
        return (
          <li
            key={record.id + date}
            className={cn("min-w-0", wide && "sm:border-t")}
          >
            <button
              type="button"
              className="group grid min-h-[3.375rem] w-full min-w-0 grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-center gap-2 rounded-md px-0.5 py-2 text-left text-small [overflow-wrap:anywhere] hover:bg-accent/40"
              aria-label={"View " + record.name + " details"}
              aria-describedby={`${occurrenceId}-schedule ${occurrenceId}-price`}
              onClick={(event) => onOpen(record.id, event.currentTarget)}
            >
              <span className="flex min-w-0 items-center gap-2 [&>span:first-child]:size-9">
                <ServiceIcon record={record} category={category} />
                <span className="min-w-0">
                  <span className="block font-semibold group-hover:underline">
                    {record.name}
                  </span>
                  <span
                    id={`${occurrenceId}-schedule`}
                    className="block text-caption text-muted-foreground"
                  >
                    {category?.name && `${category.name} · `}
                    {frequencyLabels[record.billingFrequency]}
                    {wide && (
                      <time dateTime={date} className="block">
                        {formatBillingDate(date)}
                      </time>
                    )}
                  </span>
                </span>
              </span>
              <span
                id={`${occurrenceId}-price`}
                className="min-w-0 text-right tabular-nums"
              >
                <strong className="block font-semibold">{price}</strong>
                {currencyLabel && (
                  <span className="block text-caption text-muted-foreground">
                    {currencyLabel}
                  </span>
                )}
                {converted?.status === "converted" && (
                  <span className="block text-caption text-muted-foreground">
                    ≈{" "}
                    {formatMinorUnits(
                      converted.amountMinor,
                      converted.currency,
                    )}
                  </span>
                )}
                {converted?.status === "missing-rate" && (
                  <span className="block text-caption text-muted-foreground">
                    Rate unavailable
                  </span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function AwaitingConversion({ total }: { total: SpendingTotal }) {
  if (total.complete) return null

  return (
    <span className="tabular-nums [overflow-wrap:anywhere]">
      {formatUnconvertedAmounts(total)} awaiting conversion
    </span>
  )
}

function ManageSubscriptionsLink() {
  return (
    <Button asChild variant="outline" className="min-h-11">
      <Link to={navigation.subscriptions.path}>Manage subscriptions</Link>
    </Button>
  )
}

export function CalendarPage({
  store = domainStore,
  referenceDate,
}: {
  store?: DomainStore
  referenceDate?: string
}) {
  const { subscriptions, settings, categories } = useStore(
    store,
    (state) => state.data,
  )
  const unavailable = useStore(store, selectSpendingDataUnavailable)
  const currentDay = useBillingDay()
  const today = referenceDate ?? currentDay
  const [selection, setSelection] = useState<string | null>(null)
  const [focusedDate, setFocusedDate] = useState<string | null>(null)
  const selected = selection ?? today
  const focused = focusedDate ?? selected
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const detailsTrigger = useRef<HTMLElement | null>(null)
  const monthSummaryId = useId()
  const weekStart = settings.weekStart ?? defaultWeekStart
  const monthKey = focused.slice(0, 7)
  const month = useMemo(
    () => getCalendarMonth(monthKey + "-01", weekStart),
    [monthKey, weekStart],
  )
  const payments = useMemo(
    () => getCalendarOccurrences(subscriptions, month.start, month.end),
    [subscriptions, month.start, month.end],
  )
  const monthTotal = useMemo(
    () => totalScheduledPayments(payments, settings),
    [payments, settings],
  )
  const upcoming = useMemo(
    () => getUpcomingSpending(subscriptions, today, 30, settings),
    [subscriptions, today, settings],
  )
  const eventMap = useMemo(() => {
    const byDate = new Map<string, BillingOccurrence[]>()
    for (const event of payments) {
      const group = byDate.get(event.date)
      if (group) group.push(event)
      else byDate.set(event.date, [event])
    }
    return byDate
  }, [payments])
  const records = useMemo(
    () => new Map(subscriptions.map((record) => [record.id, record])),
    [subscriptions],
  )
  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  )
  const displayedSelection =
    selected >= month.start && selected <= month.end ? selected : focused
  const daily = eventMap.get(displayedSelection) ?? []
  const dailyTotal = totalScheduledPayments(daily, settings)
  const details = detailsId ? records.get(detailsId) : undefined

  function selectDate(day: string) {
    setSelection(day)
    setFocusedDate(day)
  }

  function openDetails(id: string, trigger: HTMLElement) {
    detailsTrigger.current = trigger
    setDetailsId(id)
  }

  return (
    <>
      <PageHeader
        title={navigation.calendar.title}
        actions={unavailable && <ManageSubscriptionsLink />}
      />
      {unavailable ? (
        <SpendingDataUnavailable />
      ) : (
        <>
          <div className="grid min-w-0 items-start gap-4 @min-[40rem]/page:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] @min-[40rem]/page:gap-5 @min-[60rem]/page:gap-7">
            <CalendarGrid
              month={month}
              today={today}
              weekStart={weekStart}
              selected={selected}
              focused={focused}
              occurrences={eventMap}
              onSelect={selectDate}
              onMoveFocus={(day) => {
                if (day.slice(0, 7) === monthKey) setFocusedDate(day)
                else selectDate(day)
              }}
            />
            <div className="grid min-w-0 gap-4 @min-[40rem]/page:gap-5">
              <section aria-label="Selected date" className="min-w-0">
                <div aria-live="polite" aria-atomic="true">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <h2 className="text-section-title font-semibold tracking-[-0.025em] [overflow-wrap:anywhere]">
                      {calendarDayLabel(
                        displayedSelection,
                        displayedSelection.slice(0, 4) !== today.slice(0, 4),
                      )}
                    </h2>
                    {displayedSelection === today && (
                      <span className="text-caption font-semibold text-accent-foreground">
                        Today
                      </span>
                    )}
                  </div>
                  {daily.length > 0 ? (
                    <p className="mt-0.5 text-small text-muted-foreground">
                      {daily.length} scheduled ·{" "}
                      <strong className="font-semibold">
                        <TotalCell total={dailyTotal} />
                      </strong>
                    </p>
                  ) : (
                    <h3 className="mt-1 text-small font-normal text-muted-foreground">
                      No scheduled payments
                    </h3>
                  )}
                </div>
                {daily.length > 0 && (
                  <div className="mt-2">
                    <OccurrenceList
                      occurrences={daily}
                      records={records}
                      categories={categoryById}
                      settings={settings}
                      onOpen={openDetails}
                    />
                    {!dailyTotal.complete && (
                      <p className="mt-1 text-small text-muted-foreground">
                        <AwaitingConversion total={dailyTotal} />
                      </p>
                    )}
                  </div>
                )}
              </section>
              <section
                aria-labelledby={monthSummaryId}
                className="min-w-0 border-t pt-3"
              >
                <h2
                  id={monthSummaryId}
                  className="text-small font-semibold text-muted-foreground"
                >
                  Scheduled this month
                </h2>
                <p className="mt-0.5 text-2xl leading-tight font-semibold tracking-[-0.03em]">
                  <TotalCell total={monthTotal} />
                </p>
                <p className="mt-1 text-caption text-muted-foreground [overflow-wrap:anywhere]">
                  {payments.length} scheduled{" "}
                  {payments.length === 1 ? "payment" : "payments"}
                  {!monthTotal.complete && (
                    <>
                      {" "}
                      · <AwaitingConversion total={monthTotal} />
                    </>
                  )}
                </p>
                {!monthTotal.complete && (
                  <Button
                    asChild
                    variant="link"
                    className="min-h-11 px-0 underline"
                  >
                    <Link
                      to={`${navigation.settings.path}#${settingsSections.exchangeRates.id}`}
                    >
                      Manage exchange rates
                    </Link>
                  </Button>
                )}
                {monthKey < today.slice(0, 7) && (
                  <p className="mt-1 text-caption text-muted-foreground">
                    Past schedules are reconstructed from your current
                    subscription records and statuses.
                  </p>
                )}
              </section>
            </div>
          </div>
          <SpendingPanel
            title="Upcoming payments"
            description="Next 30 days, including today."
            controls={<ManageSubscriptionsLink />}
          >
            {upcoming.occurrences.length > 0 ? (
              <>
                <OccurrenceList
                  occurrences={upcoming.occurrences.slice(0, 6)}
                  records={records}
                  categories={categoryById}
                  settings={settings}
                  onOpen={openDetails}
                  wide
                />
                {upcoming.occurrences.length > 6 && (
                  <Link
                    className="inline-flex min-h-11 items-center rounded text-small font-medium text-primary underline underline-offset-4"
                    to={navigation.overview.path}
                  >
                    See upcoming payments in Overview
                  </Link>
                )}
              </>
            ) : (
              <EmptyState
                icon={CalendarClock}
                headingLevel={3}
                title="No upcoming payments"
                description="New schedules appear as you add or reactivate subscriptions."
              />
            )}
          </SpendingPanel>
          {details && (
            <SubscriptionDetails
              record={details}
              category={categoryById.get(details.categoryId)}
              today={today}
              onClose={() => setDetailsId(null)}
              onRestoreFocus={() =>
                requestAnimationFrame(() => detailsTrigger.current?.focus())
              }
            />
          )}
        </>
      )}
    </>
  )
}

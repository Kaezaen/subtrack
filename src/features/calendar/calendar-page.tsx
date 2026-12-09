import { cn } from "cn"
import { CalendarClock, CalendarDays, Layers } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { Link } from "react-router"
import { useStore } from "zustand"
import { navigation } from "@/app/navigation"
import { EmptyState } from "@/components/empty-state"
import { MetricCard } from "@/components/metric-card"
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
import { getUpcomingSpending, totalScheduledPayments } from "@/domain/spending"
import {
  ConversionNotice,
  formatTotal,
  SpendingDataUnavailable,
  SpendingPanel,
  TotalCell,
} from "@/features/spending/spending-ui"
import { useBillingDay } from "@/features/spending/use-billing-day"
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
        const { price, currencyLabel } = formatPriceParts(amountMinor, currency)
        const converted =
          currency === settings.baseCurrency
            ? null
            : convertMoney(amountMinor, currency, settings)
        return (
          <li
            key={record.id + date}
            className={cn(
              "grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)] items-start gap-2 py-2.5 text-small",
              wide && "sm:border-t",
            )}
          >
            <div className="flex min-w-0 items-start gap-2">
              <ServiceIcon record={record} category={category} />
              <button
                type="button"
                className="group block min-h-11 min-w-0 rounded py-0.5 text-left [overflow-wrap:anywhere]"
                aria-label={"View " + record.name + " details"}
                onClick={(event) => onOpen(record.id, event.currentTarget)}
              >
                <span className="block font-semibold group-hover:underline">
                  {record.name}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {category?.name} · {frequencyLabels[record.billingFrequency]}
                </span>
                <time
                  dateTime={date}
                  className="block text-xs text-muted-foreground"
                >
                  {formatBillingDate(date)}
                </time>
              </button>
            </div>
            <div className="min-w-0 pt-0.5 text-right tabular-nums [overflow-wrap:anywhere]">
              <p className="font-medium">{price}</p>
              {currencyLabel && (
                <p className="text-xs text-muted-foreground">{currencyLabel}</p>
              )}
              {converted?.status === "converted" && (
                <p className="text-xs text-muted-foreground">
                  ≈{" "}
                  {formatMinorUnits(converted.amountMinor, converted.currency)}
                </p>
              )}
              {converted?.status === "missing-rate" && (
                <p className="text-xs text-muted-foreground">
                  Rate unavailable
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ul>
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
  const recordNames = useMemo(
    () => new Map(subscriptions.map(({ id, name }) => [id, name])),
    [subscriptions],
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
        description="See when your active subscriptions are scheduled to bill."
        actions={
          <Button asChild variant="outline" className="min-h-11">
            <Link to={navigation.subscriptions.path}>Manage subscriptions</Link>
          </Button>
        }
      />
      {unavailable ? (
        <SpendingDataUnavailable />
      ) : (
        <>
          <section aria-label="Monthly scheduled spending">
            <dl className="grid divide-y rounded-lg border bg-card text-card-foreground sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <MetricCard
                icon={CalendarDays}
                label="Monthly scheduled spending"
                value={formatTotal(monthTotal)}
                description={
                  monthTotal.complete
                    ? "For the displayed calendar month"
                    : monthTotal.amountMinor === null
                      ? "Exchange rates unavailable"
                      : "Partial total in " + settings.baseCurrency
                }
              />
              <MetricCard
                icon={Layers}
                label="Scheduled payments"
                value={String(payments.length)}
                description={
                  new Set(payments.map(({ subscriptionId }) => subscriptionId))
                    .size + " unique subscriptions"
                }
              />
            </dl>
            <ConversionNotice
              total={monthTotal}
              title="Monthly amounts awaiting conversion"
              showRateLink
            />
            {month.start.slice(0, 7) < today.slice(0, 7) && (
              <p className="mt-2 text-small text-muted-foreground">
                Past schedules are reconstructed from your current subscription
                records and statuses.
              </p>
            )}
          </section>
          <div className="grid min-w-0 items-start gap-(--panel-gap) xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
            <CalendarGrid
              month={month}
              today={today}
              weekStart={weekStart}
              selected={selected}
              focused={focused}
              occurrences={eventMap}
              recordNames={recordNames}
              onSelect={selectDate}
              onMoveFocus={(day) => {
                if (day.slice(0, 7) === monthKey) setFocusedDate(day)
                else selectDate(day)
              }}
            />
            <SpendingPanel
              title="Selected date"
              description={calendarDayLabel(displayedSelection)}
            >
              {daily.length > 0 ? (
                <>
                  <div className="flex flex-wrap justify-between gap-1 border-b pb-2 text-small">
                    <span>Scheduled total</span>
                    <span className="font-medium">
                      <TotalCell total={dailyTotal} />
                    </span>
                  </div>
                  <OccurrenceList
                    occurrences={daily}
                    records={records}
                    categories={categoryById}
                    settings={settings}
                    onOpen={openDetails}
                  />
                  <ConversionNotice
                    total={dailyTotal}
                    title="Daily amounts awaiting conversion"
                  />
                </>
              ) : (
                <EmptyState
                  icon={CalendarDays}
                  headingLevel={3}
                  title="No scheduled payments"
                  description="Select another day to see its schedule."
                />
              )}
            </SpendingPanel>
          </div>
          <SpendingPanel
            title="Upcoming payments"
            description="Next 30 days, including today."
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

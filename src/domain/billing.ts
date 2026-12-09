import { utc } from "@date-fns/utc"
import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  endOfMonth,
  formatISO,
  parseISO,
  startOfMonth,
} from "date-fns"
import type { CurrencyCode } from "@/domain/currencies"
import {
  billingDateSchema,
  type BillingDate,
  type BillingFrequency,
  type Subscription,
} from "@/domain/schemas"

export type BillingOccurrence = {
  subscriptionId: string
  date: BillingDate
  amountMinor: number
  currency: CurrencyCode
}

const recurrenceMonths = { monthly: 1, quarterly: 3, yearly: 12 } as const
const lastBillingDate = "9999-12-31"
const maximumRangeDays = 3660
type BillingSchedule = Pick<
  Subscription,
  "firstBillingDate" | "billingFrequency" | "status"
>

function parseBillingDate(date: BillingDate) {
  // Work with calendar fields in a fixed zone without interpreting billing dates as instants.
  return parseISO(billingDateSchema.parse(date), { in: utc })
}

function makeOccurrence(
  subscription: Subscription,
  date: Date,
): BillingOccurrence {
  return {
    subscriptionId: subscription.id,
    date: formatISO(date, { representation: "date" }),
    amountMinor: subscription.amountMinor,
    currency: subscription.currency,
  }
}

function occurrenceAt(
  anchor: Date,
  frequency: BillingFrequency,
  index: number,
) {
  return frequency === "weekly"
    ? addDays(anchor, index * 7)
    : addMonths(anchor, index * recurrenceMonths[frequency])
}

function indexOnOrAfter(
  anchor: Date,
  frequency: BillingFrequency,
  reference: Date,
) {
  if (reference <= anchor) return 0

  if (frequency === "weekly") {
    return Math.ceil(differenceInCalendarDays(reference, anchor) / 7)
  }

  const index = Math.floor(
    differenceInCalendarMonths(reference, anchor) / recurrenceMonths[frequency],
  )
  return occurrenceAt(anchor, frequency, index) < reference ? index + 1 : index
}

function nextOccurrenceDate(subscription: BillingSchedule, reference: Date) {
  if (subscription.status !== "active") return null

  const anchor = parseBillingDate(subscription.firstBillingDate)
  const frequency = subscription.billingFrequency
  const next = occurrenceAt(
    anchor,
    frequency,
    indexOnOrAfter(anchor, frequency, reference),
  )
  return next.getFullYear() <= 9999 ? next : null
}

export function getNextBillingDate(
  schedule: BillingSchedule,
  reference: BillingDate,
): BillingDate | null {
  const next = nextOccurrenceDate(schedule, parseBillingDate(reference))
  return next ? formatISO(next, { representation: "date" }) : null
}

export function getNextBillingOccurrence(
  subscription: Subscription,
  reference: BillingDate,
): BillingOccurrence | null {
  const next = nextOccurrenceDate(subscription, parseBillingDate(reference))
  return next ? makeOccurrence(subscription, next) : null
}

export function isDueToday(subscription: Subscription, today: BillingDate) {
  return getNextBillingOccurrence(subscription, today)?.date === today
}

export function getDaysUntilNextPayment(
  subscription: Subscription,
  reference: BillingDate,
): number | null {
  const day = parseBillingDate(reference)
  const next = nextOccurrenceDate(subscription, day)
  return next ? differenceInCalendarDays(next, day) : null
}

function collectOccurrences(
  subscription: Subscription,
  start: Date,
  end: Date,
): BillingOccurrence[] {
  if (subscription.status !== "active") return []

  const anchor = parseBillingDate(subscription.firstBillingDate)
  const frequency = subscription.billingFrequency
  const firstIndex = indexOnOrAfter(anchor, frequency, start)
  const occurrences: BillingOccurrence[] = []

  for (let index = firstIndex; ; index++) {
    const date = occurrenceAt(anchor, frequency, index)
    if (date > end) return occurrences
    occurrences.push(makeOccurrence(subscription, date))
  }
}

export function getBillingOccurrences(
  subscription: Subscription,
  start: BillingDate,
  end: BillingDate,
): BillingOccurrence[] {
  const first = parseBillingDate(start)
  const last = parseBillingDate(end)
  const days = differenceInCalendarDays(last, first) + 1
  if (days < 1 || days > maximumRangeDays) {
    throw new RangeError(
      "A billing range must contain between 1 and 3660 calendar days.",
    )
  }
  return collectOccurrences(subscription, first, last)
}

export function compareDomainKeys(a: string, b: string) {
  if (a < b) return -1
  return a === b ? 0 : 1
}

export function getUpcomingPayments(
  subscriptions: readonly Subscription[],
  today: BillingDate,
  windowDays: 7 | 30,
): BillingOccurrence[] {
  if (windowDays !== 7 && windowDays !== 30) {
    throw new RangeError("Choose a 7- or 30-day upcoming window.")
  }
  const first = parseBillingDate(today)
  const windowEnd = addDays(first, windowDays - 1)
  const last =
    windowEnd.getFullYear() <= 9999
      ? windowEnd
      : parseBillingDate(lastBillingDate)

  return subscriptions
    .flatMap((subscription) => collectOccurrences(subscription, first, last))
    .sort(
      (a, b) =>
        compareDomainKeys(a.date, b.date) ||
        compareDomainKeys(a.subscriptionId, b.subscriptionId),
    )
}

type ScheduledBillingMonth = {
  month: string
  start: BillingDate
  end: BillingDate
  partial: boolean
  occurrences: BillingOccurrence[]
}

export function getScheduledBillingMonths(
  subscriptions: readonly Subscription[],
  today: BillingDate,
  monthCount: 3 | 6 | 12,
): ScheduledBillingMonth[] {
  if (monthCount !== 3 && monthCount !== 6 && monthCount !== 12) {
    throw new RangeError("Choose a 3-, 6-, or 12-month projection.")
  }

  const first = parseBillingDate(today)
  const firstMonth = startOfMonth(first)
  const months = new Map<string, ScheduledBillingMonth>()
  let last = first

  for (let offset = 0; offset < monthCount; offset++) {
    const monthStart = addMonths(firstMonth, offset)
    if (monthStart.getFullYear() > 9999) break

    last = endOfMonth(monthStart)
    const start =
      offset === 0 ? today : formatISO(monthStart, { representation: "date" })
    const month = start.slice(0, 7)
    months.set(month, {
      month,
      start,
      end: formatISO(last, { representation: "date" }),
      partial: offset === 0 && first.getDate() !== 1,
      occurrences: [],
    })
  }

  for (const subscription of subscriptions) {
    for (const occurrence of collectOccurrences(subscription, first, last)) {
      months.get(occurrence.date.slice(0, 7))?.occurrences.push(occurrence)
    }
  }

  return [...months.values()]
}

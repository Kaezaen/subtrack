import { utc } from "@date-fns/utc"
import {
  addDays,
  addMonths,
  endOfMonth,
  formatISO,
  getDay,
  parseISO,
  startOfMonth,
} from "date-fns"
import { compareDomainKeys, getBillingOccurrences } from "@/domain/billing"
import {
  type BillingDate,
  billingDateSchema,
  type Subscription,
  type WeekStart,
} from "@/domain/schemas"

function parseDay(day: BillingDate) {
  return parseISO(billingDateSchema.parse(day), { in: utc })
}

function labelDay(date: Date): BillingDate | null {
  const year = date.getFullYear()
  return year >= 1 && year <= 9999
    ? formatISO(date, { representation: "date" })
    : null
}

export function shiftCalendarDate(
  day: BillingDate,
  count: number,
  unit: "days" | "months",
) {
  const date = parseDay(day)
  return labelDay(
    unit === "days" ? addDays(date, count) : addMonths(date, count),
  )
}

function weekdayOffset(date: Date, weekStart: WeekStart) {
  return (getDay(date) + (weekStart === "monday" ? 6 : 0)) % 7
}

export function getWeekdayOffset(day: BillingDate, weekStart: WeekStart) {
  return weekdayOffset(parseDay(day), weekStart)
}

export function getCalendarMonth(day: BillingDate, weekStart: WeekStart) {
  const date = parseDay(day)
  const first = startOfMonth(date)
  const last = endOfMonth(date)
  const offset = weekdayOffset(first, weekStart)
  const weekCount = Math.ceil((offset + last.getDate()) / 7)
  const weeks = Array.from({ length: weekCount }, (_, week) =>
    Array.from({ length: 7 }, (_, column) =>
      labelDay(addDays(first, week * 7 + column - offset)),
    ),
  )
  return {
    start: formatISO(first, { representation: "date" }),
    end: formatISO(last, { representation: "date" }),
    weeks,
  }
}

export function getCalendarOccurrences(
  subscriptions: readonly Readonly<Subscription>[],
  start: BillingDate,
  end: BillingDate,
) {
  return subscriptions
    .flatMap((record) => getBillingOccurrences(record, start, end))
    .sort(
      (a, b) =>
        compareDomainKeys(a.date, b.date) ||
        compareDomainKeys(a.subscriptionId, b.subscriptionId),
    )
}

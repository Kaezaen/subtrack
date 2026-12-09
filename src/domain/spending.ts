import {
  type BillingOccurrence,
  compareDomainKeys,
  getUpcomingPayments,
} from "@/domain/billing"
import type { CurrencyCode } from "@/domain/currencies"
import {
  addExactMinor,
  calculateAnnualProjectedCost,
  calculateMonthlyNormalizedCost,
  compareExactMinor,
  convertExactMinor,
  exactMinor,
  type ExactMinor,
  roundMinorUnits,
} from "@/domain/money"
import {
  type ApplicationSettings,
  type BillingDate,
  billingFrequencies,
  type Subscription,
} from "@/domain/schemas"

type NativeAmount = { currency: CurrencyCode; amount: ExactMinor }
type CurrencyAmount = { currency: CurrencyCode; amountMinor: bigint }

export type SpendingTotal = {
  currency: CurrencyCode
  amountMinor: bigint | null
  complete: boolean
  unconverted: CurrencyAmount[]
}

function totalInBaseCurrency(
  entries: Iterable<NativeAmount>,
  settings: ApplicationSettings,
): SpendingTotal {
  let subtotal = exactMinor(0)
  let hasConvertedAmount = false
  const missing = new Map<CurrencyCode, ExactMinor>()

  for (const { currency, amount } of entries) {
    const converted = convertExactMinor(amount, currency, settings)
    if (converted) {
      subtotal = addExactMinor(subtotal, converted)
      hasConvertedAmount = true
    } else {
      missing.set(
        currency,
        addExactMinor(missing.get(currency) ?? exactMinor(0), amount),
      )
    }
  }

  const complete = missing.size === 0
  return {
    currency: settings.baseCurrency,
    amountMinor:
      complete || hasConvertedAmount ? roundMinorUnits(subtotal) : null,
    complete,
    unconverted: [...missing]
      .sort(([a], [b]) => compareDomainKeys(a, b))
      .map(([currency, amount]) => ({
        currency,
        amountMinor: roundMinorUnits(amount),
      })),
  }
}

function summarizeActiveSubscriptions(
  active: readonly Subscription[],
  settings: ApplicationSettings,
) {
  return {
    activeSubscriptionCount: active.length,
    monthly: totalInBaseCurrency(
      active.map((record) => ({
        currency: record.currency,
        amount: calculateMonthlyNormalizedCost(record),
      })),
      settings,
    ),
    annual: totalInBaseCurrency(
      active.map((record) => ({
        currency: record.currency,
        amount: calculateAnnualProjectedCost(record),
      })),
      settings,
    ),
  }
}

export function getSpendingSummary(
  subscriptions: readonly Subscription[],
  settings: ApplicationSettings,
) {
  return summarizeActiveSubscriptions(
    subscriptions.filter(({ status }) => status === "active"),
    settings,
  )
}

export function totalScheduledPayments(
  occurrences: readonly BillingOccurrence[],
  settings: ApplicationSettings,
) {
  return totalInBaseCurrency(
    occurrences.map(({ currency, amountMinor }) => ({
      currency,
      amount: exactMinor(amountMinor),
    })),
    settings,
  )
}

export function getUpcomingSpending(
  subscriptions: readonly Subscription[],
  today: BillingDate,
  windowDays: 7 | 30,
  settings: ApplicationSettings,
) {
  const occurrences = getUpcomingPayments(subscriptions, today, windowDays)
  return { occurrences, total: totalScheduledPayments(occurrences, settings) }
}

function groupActiveSubscriptions<Key extends string>(
  subscriptions: readonly Subscription[],
  classify: (record: Subscription) => Key,
) {
  const groups = new Map<Key, Subscription[]>()
  for (const record of subscriptions) {
    if (record.status !== "active") continue

    const key = classify(record)
    const group = groups.get(key)
    if (group) group.push(record)
    else groups.set(key, [record])
  }
  return groups
}

export function getSpendingByCategory(
  subscriptions: readonly Subscription[],
  settings: ApplicationSettings,
) {
  const categories = groupActiveSubscriptions(
    subscriptions,
    ({ categoryId }) => categoryId,
  )
  return [...categories]
    .sort(([a], [b]) => compareDomainKeys(a, b))
    .map(([categoryId, records]) => ({
      categoryId,
      ...summarizeActiveSubscriptions(records, settings),
    }))
}

export function getSpendingByBillingFrequency(
  subscriptions: readonly Subscription[],
  settings: ApplicationSettings,
) {
  const frequencies = groupActiveSubscriptions(
    subscriptions,
    ({ billingFrequency }) => billingFrequency,
  )
  return billingFrequencies.flatMap((billingFrequency) => {
    const records = frequencies.get(billingFrequency)
    return records
      ? [
          {
            billingFrequency,
            ...summarizeActiveSubscriptions(records, settings),
          },
        ]
      : []
  })
}

export function getMostExpensiveSubscriptions(
  subscriptions: readonly Subscription[],
  settings: ApplicationSettings,
) {
  const entries: {
    subscriptionId: string
    name: string
    amount: ExactMinor
  }[] = []
  const unconverted: (CurrencyAmount & { subscriptionId: string })[] = []

  for (const record of subscriptions) {
    if (record.status !== "active") continue

    const native = calculateMonthlyNormalizedCost(record)
    const amount = convertExactMinor(native, record.currency, settings)
    if (amount) {
      entries.push({ subscriptionId: record.id, name: record.name, amount })
    } else {
      unconverted.push({
        subscriptionId: record.id,
        currency: record.currency,
        amountMinor: roundMinorUnits(native),
      })
    }
  }

  return {
    currency: settings.baseCurrency,
    complete: unconverted.length === 0,
    entries: entries
      .sort(
        (a, b) =>
          compareExactMinor(b.amount, a.amount) ||
          compareDomainKeys(a.subscriptionId, b.subscriptionId),
      )
      .map(({ subscriptionId, name, amount }) => ({
        subscriptionId,
        name,
        amountMinor: roundMinorUnits(amount),
      })),
    unconverted: unconverted.sort((a, b) =>
      compareDomainKeys(a.subscriptionId, b.subscriptionId),
    ),
  }
}

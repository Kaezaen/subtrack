import {
  type BillingOccurrence,
  compareDomainKeys,
  getScheduledBillingMonths,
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
  normalizeAnnualCost,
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

type ExactSpendingTotal = {
  knownSubtotal: ExactMinor
  hasConvertedAmount: boolean
  unconverted: ReadonlyMap<CurrencyCode, ExactMinor>
}

function sumInBaseCurrency(
  entries: Iterable<NativeAmount>,
  settings: ApplicationSettings,
): ExactSpendingTotal {
  let knownSubtotal = exactMinor(0)
  let hasConvertedAmount = false
  const missing = new Map<CurrencyCode, ExactMinor>()

  for (const { currency, amount } of entries) {
    const converted = convertExactMinor(amount, currency, settings)
    if (converted) {
      knownSubtotal = addExactMinor(knownSubtotal, converted)
      hasConvertedAmount = true
    } else {
      missing.set(
        currency,
        addExactMinor(missing.get(currency) ?? exactMinor(0), amount),
      )
    }
  }

  return { knownSubtotal, hasConvertedAmount, unconverted: missing }
}

function roundSpendingTotal(
  { knownSubtotal, hasConvertedAmount, unconverted }: ExactSpendingTotal,
  currency: CurrencyCode,
  roundedSubtotal = roundMinorUnits(knownSubtotal),
): SpendingTotal {
  const complete = unconverted.size === 0
  return {
    currency,
    amountMinor: complete || hasConvertedAmount ? roundedSubtotal : null,
    complete,
    unconverted: [...unconverted]
      .sort(([a], [b]) => compareDomainKeys(a, b))
      .map(([currency, amount]) => ({
        currency,
        amountMinor: roundMinorUnits(amount),
      })),
  }
}

function totalInBaseCurrency(
  entries: Iterable<NativeAmount>,
  settings: ApplicationSettings,
): SpendingTotal {
  return roundSpendingTotal(
    sumInBaseCurrency(entries, settings),
    settings.baseCurrency,
  )
}

function exactRecurringTotals(
  active: readonly Subscription[],
  settings: ApplicationSettings,
) {
  const annual = sumInBaseCurrency(
    active.map((record) => ({
      currency: record.currency,
      amount: calculateAnnualProjectedCost(record),
    })),
    settings,
  )
  return {
    activeSubscriptionCount: active.length,
    monthly: {
      ...annual,
      knownSubtotal: normalizeAnnualCost(annual.knownSubtotal),
      unconverted: new Map(
        [...annual.unconverted].map(([currency, amount]) => [
          currency,
          normalizeAnnualCost(amount),
        ]),
      ),
    },
    annual,
  }
}

function roundRecurringTotals(
  totals: ReturnType<typeof exactRecurringTotals>,
  currency: CurrencyCode,
  monthlySubtotal?: bigint,
  annualSubtotal?: bigint,
) {
  return {
    activeSubscriptionCount: totals.activeSubscriptionCount,
    monthly: roundSpendingTotal(totals.monthly, currency, monthlySubtotal),
    annual: roundSpendingTotal(totals.annual, currency, annualSubtotal),
  }
}

function summarizeActiveSubscriptions(
  active: readonly Subscription[],
  settings: ApplicationSettings,
) {
  return roundRecurringTotals(
    exactRecurringTotals(active, settings),
    settings.baseCurrency,
  )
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

export function getScheduledSpendingProjection(
  subscriptions: readonly Subscription[],
  today: BillingDate,
  months: 3 | 6 | 12,
  settings: ApplicationSettings,
) {
  return getScheduledBillingMonths(subscriptions, today, months).map(
    ({ occurrences, ...calendarMonth }) => ({
      ...calendarMonth,
      occurrenceCount: occurrences.length,
      total: totalScheduledPayments(occurrences, settings),
    }),
  )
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

type ExactRankingEntry = {
  subscriptionId: string
  name: string
  amount: ExactMinor
}

function rankRecurringSpending(
  subscriptions: readonly Subscription[],
  settings: ApplicationSettings,
) {
  const entries: ExactRankingEntry[] = []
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
    entries: entries.sort(
      (a, b) =>
        compareExactMinor(b.amount, a.amount) ||
        compareDomainKeys(a.subscriptionId, b.subscriptionId),
    ),
    unconverted: unconverted.sort((a, b) =>
      compareDomainKeys(a.subscriptionId, b.subscriptionId),
    ),
  }
}

function roundRankingEntry({
  subscriptionId,
  name,
  amount,
}: ExactRankingEntry) {
  return { subscriptionId, name, amountMinor: roundMinorUnits(amount) }
}

export function getMostExpensiveSubscriptions(
  subscriptions: readonly Subscription[],
  settings: ApplicationSettings,
) {
  const { currency, complete, entries, unconverted } = rankRecurringSpending(
    subscriptions,
    settings,
  )
  return {
    currency,
    complete,
    entries: entries.map(roundRankingEntry),
    unconverted,
  }
}

function spendingShareTenths(part: ExactMinor, total: ExactMinor) {
  if (total.numerator === 0n) return null

  return Number(
    roundMinorUnits({
      numerator: part.numerator * total.denominator * 1000n,
      denominator: part.denominator * total.numerator,
    }),
  )
}

function apportionSubtotal(
  amounts: ExactMinor[],
  overallSubtotal: ExactMinor,
): bigint[] {
  // Start from each floor and give the remaining minor units to the largest
  // fractional parts. Equal fractions retain the report's group order.
  const rounded = amounts.map(
    ({ numerator, denominator }) => numerator / denominator,
  )
  const remaining =
    roundMinorUnits(overallSubtotal) -
    rounded.reduce((total, amount) => total + amount, 0n)
  if (remaining === 0n) return rounded

  const byRemainder = amounts
    .map(({ numerator, denominator }, index) => ({
      index,
      fraction: { numerator: numerator % denominator, denominator },
    }))
    .sort(
      (a, b) => compareExactMinor(b.fraction, a.fraction) || a.index - b.index,
    )
  for (const { index } of byRemainder.slice(0, Number(remaining))) {
    rounded[index] += 1n
  }
  return rounded
}

function recurringGroups<Key extends string>(
  groups: [Key, readonly Subscription[]][],
  overall: ReturnType<typeof exactRecurringTotals>,
  settings: ApplicationSettings,
) {
  const totals = groups.map(([, records]) =>
    exactRecurringTotals(records, settings),
  )
  const monthlySubtotals = apportionSubtotal(
    totals.map(({ monthly }) => monthly.knownSubtotal),
    overall.monthly.knownSubtotal,
  )
  const annualSubtotals = apportionSubtotal(
    totals.map(({ annual }) => annual.knownSubtotal),
    overall.annual.knownSubtotal,
  )

  return groups.map(([key], index) => ({
    key,
    ...roundRecurringTotals(
      totals[index],
      settings.baseCurrency,
      monthlySubtotals[index],
      annualSubtotals[index],
    ),
    shareTenths: spendingShareTenths(
      totals[index].annual.knownSubtotal,
      overall.annual.knownSubtotal,
    ),
    exactKnownAnnual: totals[index].annual.knownSubtotal,
  }))
}

export function getRecurringSpendingReport(
  subscriptions: readonly Subscription[],
  settings: ApplicationSettings,
) {
  const active = subscriptions.filter(({ status }) => status === "active")
  const overall = exactRecurringTotals(active, settings)
  const { entries, ...ranking } = rankRecurringSpending(active, settings)
  const [largest, runnerUp] = entries
  const categories = groupActiveSubscriptions(
    active,
    ({ categoryId }) => categoryId,
  )
  const frequencies = groupActiveSubscriptions(
    active,
    ({ billingFrequency }) => billingFrequency,
  )

  return {
    summary: roundRecurringTotals(overall, settings.baseCurrency),
    categories: recurringGroups(
      [...categories].sort(([a], [b]) => compareDomainKeys(a, b)),
      overall,
      settings,
    ).map(({ key: categoryId, ...totals }) => ({ categoryId, ...totals })),
    frequencies: recurringGroups(
      billingFrequencies.map((frequency) => [
        frequency,
        frequencies.get(frequency) ?? [],
      ]),
      overall,
      settings,
    ).map(({ key: billingFrequency, ...totals }) => ({
      billingFrequency,
      ...totals,
    })),
    ranking: {
      ...ranking,
      leadingSubscriptionId:
        largest &&
        (!runnerUp || compareExactMinor(largest.amount, runnerUp.amount) > 0)
          ? largest.subscriptionId
          : null,
      entries: entries.map((entry) => ({
        ...roundRankingEntry(entry),
        shareTenths: spendingShareTenths(
          entry.amount,
          overall.monthly.knownSubtotal,
        ),
      })),
    },
  }
}

function uniquePositiveLeader<T>(
  entries: readonly T[],
  scoreOf: (entry: T) => bigint,
): T | null {
  let leader: T | null = null
  let best = 0n

  for (const entry of entries) {
    const score = scoreOf(entry)
    if (score > best) {
      leader = entry
      best = score
    } else if (score === best) {
      leader = null
    }
  }

  return leader
}

export function getSpendingInsights(
  report: ReturnType<typeof getRecurringSpendingReport>,
  projection: readonly ReturnType<
    typeof getScheduledSpendingProjection
  >[number][],
) {
  const monthly = report.summary.monthly
  const hasCompleteRecurringCosts =
    monthly.complete && (monthly.amountMinor ?? 0n) > 0n
  const highestMonthlyCost = report.ranking.entries[0]?.amountMinor ?? 0n
  const largestCategory = hasCompleteRecurringCosts
    ? uniquePositiveLeader(report.categories, ({ shareTenths }) =>
        BigInt(shareTenths ?? 0),
      )
    : null
  const peak = projection.every(({ total }) => total.complete)
    ? uniquePositiveLeader(projection, ({ total }) => total.amountMinor ?? 0n)
    : null

  return {
    largestCategoryId: largestCategory?.categoryId ?? null,
    largestSubscriptionId:
      hasCompleteRecurringCosts && highestMonthlyCost > 0n
        ? report.ranking.leadingSubscriptionId
        : null,
    peakMonth: peak?.month ?? null,
  }
}

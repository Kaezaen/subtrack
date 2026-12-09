import { compareDomainKeys, getNextBillingDate } from "@/domain/billing"
import { type CurrencyCode, currencyFractionDigits } from "@/domain/currencies"
import {
  calculateAnnualProjectedCost,
  calculateMonthlyNormalizedCost,
  compareExactMinor,
  convertExactMinor,
  type ExactMinor,
  formatMinorUnits,
  roundMinorUnits,
} from "@/domain/money"
import type {
  ApplicationSettings,
  BillingDate,
  Category,
  Subscription,
  SubscriptionStatus,
} from "@/domain/schemas"

export const frequencyLabels = {
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
}
export const statusLabels = {
  active: "Active",
  paused: "Paused",
  cancelled: "Cancelled",
}

export function formatPriceParts(
  amountMinor: number | bigint,
  currency: CurrencyCode,
) {
  const price = formatMinorUnits(amountMinor, currency)
  return { price, currencyLabel: price.includes(currency) ? null : currency }
}

export function lifecycleActions(
  status: SubscriptionStatus,
): readonly ("pause" | "cancel" | "reactivate")[] {
  if (status === "active") return ["pause", "cancel"]
  if (status === "paused") return ["reactivate", "cancel"]
  return ["reactivate"]
}

export const sortOptions = {
  "name-asc": "Name (A to Z)",
  "name-desc": "Name (Z to A)",
  next: "Next billing date",
  recent: "Recently added",
  "cost-high": "Highest recurring cost",
  "cost-low": "Lowest recurring cost",
}

type SubscriptionSort = keyof typeof sortOptions

export function isSubscriptionSort(value: string): value is SubscriptionSort {
  return Object.hasOwn(sortOptions, value)
}

export function isRecurringCostSort(sort: SubscriptionSort) {
  return sort === "cost-low" || sort === "cost-high"
}

export type SubscriptionFilters = {
  query: string
  status: string
  category: string
  frequency: string
  sort: SubscriptionSort
}
export const defaultFilters: SubscriptionFilters = {
  query: "",
  status: "",
  category: "",
  frequency: "",
  sort: "next",
}

const nameCollator = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
})

const billingDateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
})

export function localDateToday() {
  const now = new Date()
  return [
    String(now.getFullYear()).padStart(4, "0"),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

export function formatBillingDate(date: BillingDate) {
  return billingDateFormatter.format(new Date(date + "T00:00:00Z"))
}

export function parsePrice(
  input: string,
  currency: CurrencyCode,
): { amountMinor: number } | { error: string } {
  const price = input.trim()
  if (!price) return { error: "Enter a subscription price." }
  if (price.length > 32 || !/^\d+(?:\.\d+)?$/.test(price)) {
    return {
      error: "Enter a non-negative amount using digits and a decimal point.",
    }
  }
  const [whole, fraction = ""] = price.split(".")
  const digits = currencyFractionDigits[currency]
  if (fraction.length > digits) {
    return {
      error:
        digits === 0
          ? currency + " uses whole amounts."
          : "Use at most " + digits + " decimal places for " + currency + ".",
    }
  }
  const minor = BigInt(whole + fraction.padEnd(digits, "0"))
  if (minor > BigInt(Number.MAX_SAFE_INTEGER))
    return { error: "Enter a smaller amount." }
  return { amountMinor: Number(minor) }
}

export function priceInputValue(amountMinor: number, currency: CurrencyCode) {
  const digits = currencyFractionDigits[currency]
  if (!digits) return String(amountMinor)
  const value = String(amountMinor).padStart(digits + 1, "0")
  return value.slice(0, -digits) + "." + value.slice(-digits)
}

type PreviewInput = Pick<
  Subscription,
  "amountMinor" | "billingFrequency" | "firstBillingDate" | "status"
>

export function subscriptionPreview(input: PreviewInput, today: BillingDate) {
  if (input.status !== "active") return null
  return {
    monthly: roundMinorUnits(calculateMonthlyNormalizedCost(input)),
    annual: roundMinorUnits(calculateAnnualProjectedCost(input)),
    nextBillingDate: getNextBillingDate(input, today),
  }
}

export type SubscriptionRow = {
  record: Readonly<Subscription>
  category: Readonly<Category> | undefined
  nextBillingDate: BillingDate | null
  missingRate: boolean
  commonCost: ExactMinor | null
}

function compareRows(
  a: SubscriptionRow,
  b: SubscriptionRow,
  sort: SubscriptionSort,
) {
  const nameOrder = nameCollator.compare(a.record.name, b.record.name)
  let order = 0
  if (sort === "recent") {
    order = Date.parse(b.record.createdAt) - Date.parse(a.record.createdAt)
  } else if (sort === "next") {
    order = compareDomainKeys(
      a.nextBillingDate ?? "~",
      b.nextBillingDate ?? "~",
    )
  } else if (sort === "name-desc") {
    order = -nameOrder
  } else if (isRecurringCostSort(sort)) {
    const rank = (row: SubscriptionRow) =>
      row.commonCost ? 0 : row.missingRate ? 1 : 2
    order = rank(a) - rank(b)
    if (order === 0 && a.commonCost && b.commonCost) {
      order =
        compareExactMinor(a.commonCost, b.commonCost) *
        (sort === "cost-high" ? -1 : 1)
    }
  }
  return order || nameOrder || compareDomainKeys(a.record.id, b.record.id)
}

export function getSubscriptionRows(
  subscriptions: readonly Readonly<Subscription>[],
  categories: readonly Readonly<Category>[],
  settings: ApplicationSettings,
  filters: SubscriptionFilters,
  today: BillingDate,
): SubscriptionRow[] {
  const categoryById = new Map(
    categories.map((category) => [category.id, category]),
  )
  const query = filters.query.trim().toLocaleLowerCase("en")
  const byCost = isRecurringCostSort(filters.sort)
  const rows: SubscriptionRow[] = []
  for (const record of subscriptions) {
    if (filters.status && record.status !== filters.status) continue
    if (filters.category && record.categoryId !== filters.category) continue
    if (filters.frequency && record.billingFrequency !== filters.frequency)
      continue
    const category = categoryById.get(record.categoryId)
    if (
      query &&
      ![record.name, category?.name, record.paymentMethod].some((value) =>
        value?.toLocaleLowerCase("en").includes(query),
      )
    )
      continue

    const commonCost =
      byCost && record.status === "active"
        ? convertExactMinor(
            calculateMonthlyNormalizedCost(record),
            record.currency,
            settings,
          )
        : null
    rows.push({
      record,
      category,
      commonCost,
      nextBillingDate: getNextBillingDate(record, today),
      missingRate: byCost && record.status === "active" && commonCost === null,
    })
  }
  return rows.sort((a, b) => compareRows(a, b, filters.sort))
}

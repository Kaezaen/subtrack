import { type CurrencyCode, currencyFractionDigits } from "@/domain/currencies"
import {
  amountMinorSchema,
  type ApplicationSettings,
  exchangeRateSchema,
  type Subscription,
} from "@/domain/schemas"

export type ExactMinor = Readonly<{ numerator: bigint; denominator: bigint }>
type RecurringCost = Pick<
  Subscription,
  "amountMinor" | "billingFrequency" | "status"
>

const paymentsPerYear = {
  weekly: 52n,
  monthly: 12n,
  quarterly: 4n,
  yearly: 1n,
} as const

export function exactMinor(amount: number | bigint): ExactMinor {
  return { numerator: BigInt(amount), denominator: 1n }
}

export function compareExactMinor(a: ExactMinor, b: ExactMinor) {
  const left = a.numerator * b.denominator
  const right = b.numerator * a.denominator
  if (left < right) return -1
  return left === right ? 0 : 1
}

function greatestCommonDivisor(a: bigint, b: bigint): bigint {
  while (b !== 0n) {
    ;[a, b] = [b, a % b]
  }
  return a
}

export function addExactMinor(a: ExactMinor, b: ExactMinor): ExactMinor {
  const divisor = greatestCommonDivisor(a.denominator, b.denominator)
  const aScale = b.denominator / divisor
  const bScale = a.denominator / divisor
  return {
    numerator: a.numerator * aScale + b.numerator * bScale,
    denominator: a.denominator * aScale,
  }
}

export function roundMinorUnits({
  numerator,
  denominator,
}: ExactMinor): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n)
}

export function calculateAnnualProjectedCost(
  subscription: RecurringCost,
): ExactMinor {
  if (subscription.status !== "active") return exactMinor(0)

  return exactMinor(
    BigInt(subscription.amountMinor) *
      paymentsPerYear[subscription.billingFrequency],
  )
}

export function calculateMonthlyNormalizedCost(
  subscription: RecurringCost,
): ExactMinor {
  return normalizeAnnualCost(calculateAnnualProjectedCost(subscription))
}

export function normalizeAnnualCost({
  numerator,
  denominator,
}: ExactMinor): ExactMinor {
  return { numerator, denominator: denominator * 12n }
}

function minorUnitsPerMajorUnit(currency: CurrencyCode) {
  return 10n ** BigInt(currencyFractionDigits[currency])
}

export function convertExactMinor(
  amount: ExactMinor,
  sourceCurrency: CurrencyCode,
  settings: ApplicationSettings,
): ExactMinor | null {
  const { baseCurrency, exchangeRates } = settings
  if (sourceCurrency === baseCurrency) return amount

  const rate = exchangeRates[sourceCurrency]
  if (rate === undefined) return null

  const [whole, fraction = ""] = exchangeRateSchema.parse(rate).split(".")
  return {
    numerator:
      amount.numerator *
      BigInt(whole + fraction) *
      minorUnitsPerMajorUnit(baseCurrency),
    denominator:
      amount.denominator *
      10n ** BigInt(fraction.length) *
      minorUnitsPerMajorUnit(sourceCurrency),
  }
}

export function convertMoney(
  amountMinor: number,
  sourceCurrency: CurrencyCode,
  settings: ApplicationSettings,
) {
  const amount = convertExactMinor(
    exactMinor(amountMinorSchema.parse(amountMinor)),
    sourceCurrency,
    settings,
  )
  if (!amount) {
    return {
      status: "missing-rate",
      sourceCurrency,
      targetCurrency: settings.baseCurrency,
      amountMinor,
    } as const
  }
  return {
    status: "converted",
    currency: settings.baseCurrency,
    amountMinor: roundMinorUnits(amount),
  } as const
}

export function formatMinorUnits(
  amountMinor: number | bigint,
  currency: CurrencyCode,
  locale = "en-US",
) {
  const amount =
    typeof amountMinor === "bigint"
      ? amountMinor
      : BigInt(amountMinorSchema.parse(amountMinor))
  if (amount < 0n)
    throw new RangeError("Subscription amounts must be non-negative.")

  const fractionDigits = currencyFractionDigits[currency]
  const scale = minorUnitsPerMajorUnit(currency)
  const formatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })
  if (fractionDigits === 0) return formatter.format(amount)

  const fraction = new Intl.NumberFormat(locale, {
    useGrouping: false,
    minimumIntegerDigits: fractionDigits,
  }).format(amount % scale)

  return formatter
    .formatToParts(amount / scale)
    .map((part) => (part.type === "fraction" ? fraction : part.value))
    .join("")
}

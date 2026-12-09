import * as z from "zod/mini"
import { currencyCodes } from "@/domain/currencies"

export const schemaVersion = 1
export const billingFrequencies = [
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
] as const
export const billingFrequencySchema = z.enum(billingFrequencies)
export const subscriptionStatusSchema = z.enum([
  "active",
  "paused",
  "cancelled",
])
export const currencyCodeSchema = z.enum(currencyCodes)
export const weekStartSchema = z.enum(["sunday", "monday"])
export type WeekStart = z.infer<typeof weekStartSchema>
export const defaultWeekStart: WeekStart = "sunday"
export const billingDateSchema = z.iso
  .date()
  .check(
    z.refine(
      (date) => date >= "0001-01-01",
      "Billing dates must use years 0001 through 9999.",
    ),
  )
export const amountMinorSchema = z.int().check(z.nonnegative())

const hexColorSchema = z.string().check(z.regex(/^#[\dA-Fa-f]{6}$/))
const categoryIdSchema = z.string().check(z.regex(/^[a-z][a-z\d-]{0,39}$/))
const timestampSchema = z.iso
  .datetime({ offset: true })
  .check(
    z.refine(
      (value) => !/\.\d{4,}/.test(value),
      "Use timestamps with at most millisecond precision.",
    ),
  )
const subscriptionIdSchema = z.uuid().check(z.toLowerCase())

function isCardNumber(digits: string) {
  if (digits.length < 13 || digits.length > 19) return false

  let checksum = 0
  for (let index = digits.length - 1; index >= 0; index--) {
    const digit = Number(digits[index])
    const contribution =
      (digits.length - 1 - index) % 2 === 0 ? digit : digit * 2
    checksum += contribution > 9 ? contribution - 9 : contribution
  }
  return checksum % 10 === 0
}

function containsNoCardNumbers(text: string) {
  const sequences = text.match(/\d(?:[\p{Zs}\p{Pd}\t−]*\d){12,}/gu) ?? []
  return !sequences.some((sequence) => {
    const groups = sequence.split(/\D+/)
    return groups.some((_, start) => {
      let digits = ""
      for (let end = start; end < groups.length; end++) {
        digits += groups[end]
        if (digits.length > 19) break
        if (isCardNumber(digits)) return true
      }
      return false
    })
  })
}

const nameSchema = z
  .string()
  .check(
    z.trim(),
    z.minLength(1),
    z.maxLength(120),
    z.refine(
      containsNoCardNumbers,
      "Full payment card numbers cannot be stored.",
    ),
  )
const paymentMethodSchema = z
  .string()
  .check(
    z.trim(),
    z.minLength(1),
    z.maxLength(80),
    z.refine(
      containsNoCardNumbers,
      "Use a payment method label without a full card number.",
    ),
  )
const notesSchema = z
  .string()
  .check(
    z.trim(),
    z.maxLength(1000),
    z.refine(
      containsNoCardNumbers,
      "Full payment card numbers cannot be stored.",
    ),
  )
const websiteUrlSchema = z.string().check(
  z.trim(),
  z.maxLength(2048),
  z.refine((value) => {
    if (!/^https?:\/\/[^/\\\s]/i.test(value) || /[\s\\]/.test(value))
      return false
    try {
      const url = new URL(value)
      return (
        Boolean(url.hostname) &&
        !url.username &&
        !url.password &&
        containsNoCardNumbers(decodeURIComponent(value).replaceAll("+", " "))
      )
    } catch {
      return false
    }
  }, "Enter an HTTP or HTTPS URL without embedded credentials or card numbers."),
)

const subscriptionFields = {
  name: nameSchema,
  amountMinor: amountMinorSchema,
  currency: currencyCodeSchema,
  billingFrequency: billingFrequencySchema,
  firstBillingDate: billingDateSchema,
  categoryId: categoryIdSchema,
  status: subscriptionStatusSchema,
  paymentMethod: z.optional(paymentMethodSchema),
  websiteUrl: z.optional(websiteUrlSchema),
  notes: z.optional(notesSchema),
  color: z.optional(hexColorSchema),
}

export const subscriptionCreateSchema = z.strictObject({
  ...subscriptionFields,
  status: z.optional(subscriptionStatusSchema),
})

export const subscriptionUpdateSchema = z
  .partial(
    z.strictObject({
      ...subscriptionFields,
      paymentMethod: z.nullable(paymentMethodSchema),
      websiteUrl: z.nullable(websiteUrlSchema),
      notes: z.nullable(notesSchema),
      color: z.nullable(hexColorSchema),
    }),
  )
  .check(
    z.refine(
      (input) => Object.values(input).some((value) => value !== undefined),
      "Provide at least one subscription change.",
    ),
  )

export const subscriptionSchema = z
  .strictObject({
    ...subscriptionFields,
    id: subscriptionIdSchema,
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .check(
    z.refine(
      ({ createdAt, updatedAt }) =>
        Date.parse(createdAt) <= Date.parse(updatedAt),
      "The updated timestamp must be on or after the created timestamp.",
    ),
  )

export const categorySchema = z.strictObject({
  id: categoryIdSchema,
  name: z
    .string()
    .check(
      z.trim(),
      z.minLength(1),
      z.maxLength(60),
      z.refine(
        containsNoCardNumbers,
        "Full payment card numbers cannot be stored.",
      ),
    ),
  color: hexColorSchema,
  icon: z.enum([
    "film",
    "music",
    "briefcase",
    "sparkles",
    "code",
    "server",
    "graduation-cap",
    "gamepad-2",
    "heart",
    "shapes",
  ]),
})

export const exchangeRateSchema = z.string().check(
  z.regex(
    /^(0|[1-9]\d{0,11})(\.\d{1,12})?$/,
    "Use a plain decimal with at most 12 integer and 12 fractional digits.",
  ),
  z.refine((rate) => /[1-9]/.test(rate), "The rate must be positive."),
)
export const currencyRatesSchema = z.partialRecord(
  currencyCodeSchema,
  exchangeRateSchema,
)

export const applicationSettingsSchema = z
  .strictObject({
    baseCurrency: currencyCodeSchema,
    exchangeRates: currencyRatesSchema,
    weekStart: z.optional(weekStartSchema),
  })
  .check(
    z.refine(
      ({ baseCurrency, exchangeRates }) =>
        exchangeRates[baseCurrency] === undefined,
      "The base currency already has an identity rate.",
    ),
  )

export const applicationPreferencesUpdateSchema = z
  .strictObject({
    baseCurrency: z.optional(currencyCodeSchema),
    weekStart: z.optional(weekStartSchema),
  })
  .check(
    z.refine(
      ({ baseCurrency, weekStart }) =>
        baseCurrency !== undefined || weekStart !== undefined,
      "Choose a currency or a calendar week start.",
    ),
  )

export const persistedDomainSchema = z
  .strictObject({
    schemaVersion: z.literal(schemaVersion),
    subscriptions: z.array(subscriptionSchema).check(z.maxLength(2000)),
    categories: z.array(categorySchema).check(z.minLength(1), z.maxLength(100)),
    settings: applicationSettingsSchema,
  })
  .check(
    z.superRefine((snapshot, context) => {
      const categoryIds = new Set<string>()
      snapshot.categories.forEach(({ id }, index) => {
        if (categoryIds.has(id)) {
          context.addIssue({
            code: "custom",
            path: ["categories", index, "id"],
            message: "Category IDs must be unique.",
          })
        }
        categoryIds.add(id)
      })

      const subscriptionIds = new Set<string>()
      snapshot.subscriptions.forEach(({ id, categoryId }, index) => {
        if (subscriptionIds.has(id)) {
          context.addIssue({
            code: "custom",
            path: ["subscriptions", index, "id"],
            message: "Subscription IDs must be unique.",
          })
        }
        subscriptionIds.add(id)
        if (!categoryIds.has(categoryId)) {
          context.addIssue({
            code: "custom",
            path: ["subscriptions", index, "categoryId"],
            message: "Choose a category in this snapshot.",
          })
        }
      })
    }),
  )

export type BillingDate = z.infer<typeof billingDateSchema>
export type BillingFrequency = z.infer<typeof billingFrequencySchema>
export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>
export type Subscription = z.infer<typeof subscriptionSchema>
export type SubscriptionCreateInput = z.infer<typeof subscriptionCreateSchema>
export type SubscriptionUpdateInput = z.infer<typeof subscriptionUpdateSchema>
export type Category = z.infer<typeof categorySchema>
export type ApplicationSettings = z.infer<typeof applicationSettingsSchema>
export type CurrencyRates = z.infer<typeof currencyRatesSchema>
export type DomainSnapshot = z.infer<typeof persistedDomainSchema>

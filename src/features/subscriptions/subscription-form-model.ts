import { type CurrencyCode } from "@/domain/currencies"
import {
  billingDateSchema,
  type Category,
  type Subscription,
  subscriptionCreateSchema,
} from "@/domain/schemas"
import { parsePrice, priceInputValue } from "./subscription-model"

export function initialDraft(
  record: Readonly<Subscription> | undefined,
  baseCurrency: CurrencyCode,
  today: string,
  categories: readonly Readonly<Category>[],
) {
  return {
    name: record?.name ?? "",
    price: record ? priceInputValue(record.amountMinor, record.currency) : "",
    currency: record?.currency ?? baseCurrency,
    billingFrequency: record?.billingFrequency ?? "monthly",
    firstBillingDate: record?.firstBillingDate ?? today,
    categoryId:
      record?.categoryId ??
      categories.find(({ id }) => id === "other")?.id ??
      categories[0]?.id ??
      "",
    paymentMethod: record?.paymentMethod ?? "",
    websiteUrl: record?.websiteUrl ?? "",
    notes: record?.notes ?? "",
    color: record?.color ?? "",
  }
}

export type Draft = ReturnType<typeof initialDraft>
export type DraftField = keyof Draft
export type FieldErrors = Partial<Record<DraftField, string>>
export const optionalFields = [
  "paymentMethod",
  "websiteUrl",
  "notes",
  "color",
] as const

export function validateDraft(
  draft: Draft,
  status: Subscription["status"],
  categories: readonly Readonly<Category>[],
) {
  const price = parsePrice(draft.price, draft.currency)
  const parsed = subscriptionCreateSchema.safeParse({
    name: draft.name,
    amountMinor: "amountMinor" in price ? price.amountMinor : 0,
    currency: draft.currency,
    billingFrequency: draft.billingFrequency,
    firstBillingDate: draft.firstBillingDate,
    categoryId: draft.categoryId,
    status,
    paymentMethod: draft.paymentMethod.trim() || undefined,
    websiteUrl: draft.websiteUrl.trim() || undefined,
    notes: draft.notes.trim() || undefined,
    color: draft.color || undefined,
  })
  const errors: FieldErrors = {}
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0]
      if (typeof field === "string" && Object.hasOwn(draft, field)) {
        errors[field as DraftField] ??= issue.message
      }
    }
  }
  if ("error" in price) errors.price = price.error
  if (!draft.name.trim()) errors.name = "Enter a service name."
  if (!billingDateSchema.safeParse(draft.firstBillingDate).success)
    errors.firstBillingDate = "Enter a valid first billing date."
  if (!categories.some(({ id }) => id === draft.categoryId))
    errors.categoryId = "Choose an existing category."
  return {
    errors,
    input:
      parsed.success && Object.keys(errors).length === 0 ? parsed.data : null,
  }
}

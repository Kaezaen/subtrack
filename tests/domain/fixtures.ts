import type { Subscription, SubscriptionCreateInput } from "@/domain/schemas"

export const sampleInput = {
  name: "Example subscription",
  amountMinor: 2099,
  currency: "USD",
  billingFrequency: "monthly",
  firstBillingDate: "2024-01-31",
  categoryId: "productivity",
  status: "active",
} as const satisfies SubscriptionCreateInput

export const firstId = "00000000-0000-4000-8000-000000000001"
export const secondId = "00000000-0000-4000-8000-000000000002"
export const firstTimestamp = "2024-01-31T00:00:00.000Z"
export const secondTimestamp = "2024-02-15T07:00:00.000Z"

export function subscription(
  overrides: Partial<Subscription> = {},
): Subscription {
  return {
    ...sampleInput,
    id: firstId,
    createdAt: firstTimestamp,
    updatedAt: firstTimestamp,
    ...overrides,
  }
}

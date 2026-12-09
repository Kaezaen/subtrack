import { describe, expect, it } from "vitest"
import { createDefaultSnapshot } from "@/domain/defaults"
import {
  exchangeRateSchema,
  persistedDomainSchema,
  subscriptionCreateSchema,
  subscriptionUpdateSchema,
} from "@/domain/schemas"
import { sampleInput, subscription } from "./fixtures"

describe("subscription validation", () => {
  it("normalizes service names and accepts optional metadata", () => {
    const input = subscriptionCreateSchema.parse({
      ...sampleInput,
      name: "  Example subscription  ",
      paymentMethod: "  Personal Visa  ",
      websiteUrl: "https://example.com/billing",
      notes: "Review before renewing.",
      color: "#426C59",
    })

    expect(input).toEqual({
      ...sampleInput,
      paymentMethod: "Personal Visa",
      websiteUrl: "https://example.com/billing",
      notes: "Review before renewing.",
      color: "#426C59",
    })
  })

  it.each([
    ["name", ""],
    ["name", "a".repeat(121)],
    ["currency", "XYZ"],
    ["amountMinor", -1],
    ["amountMinor", NaN],
    ["amountMinor", Infinity],
    ["amountMinor", Number.MAX_SAFE_INTEGER + 1],
    ["amountMinor", 1.5],
    ["firstBillingDate", "2023-02-29"],
    ["firstBillingDate", "2024-04-31"],
    ["firstBillingDate", "2024-1-31"],
    ["firstBillingDate", "0000-01-01"],
    ["categoryId", "Invalid category ID"],
    ["status", "archived"],
    ["billingFrequency", "daily"],
    ["websiteUrl", "javascript:foo"],
    ["websiteUrl", "https://user:secret@example.com"],
    ["websiteUrl", "https:example.com"],
    [
      "websiteUrl",
      "https://example.com/?card=%34%31%31%31%2D1111%2D1111%2D1111",
    ],
    ["paymentMethod", "Visa 4111 1111 1111 1111"],
    ["paymentMethod", "Visa 4111–1111–1111–1111"],
    ["paymentMethod", "Visa 4111 1111 1111 1111 2027"],
    ["notes", "Card 4111-1111-1111-1111"],
    ["color", "red"],
  ])("rejects invalid %s (%s)", (field, value) => {
    expect(
      subscriptionCreateSchema.safeParse({ ...sampleInput, [field]: value })
        .success,
    ).toBe(false)
  })

  it("accepts zero, the greatest safe integer, and a real leap date", () => {
    for (const amountMinor of [0, Number.MAX_SAFE_INTEGER]) {
      expect(
        subscriptionCreateSchema.safeParse({
          ...sampleInput,
          amountMinor,
          firstBillingDate: "2000-02-29",
        }).success,
      ).toBe(true)
    }
  })

  it("keeps IDs, timestamps, and derived dates outside the mutation input", () => {
    expect(
      subscriptionCreateSchema.safeParse({
        ...sampleInput,
        nextBillingDate: "2024-02-29",
      }).success,
    ).toBe(false)
    expect(
      subscriptionUpdateSchema.safeParse({
        createdAt: "2024-01-31T00:00:00.000Z",
      }).success,
    ).toBe(false)
    expect(subscriptionUpdateSchema.parse({ notes: null })).toEqual({
      notes: null,
    })
  })
})

describe("persisted domain validation", () => {
  it("initializes ten stable categories, IDR, and no subscriptions", () => {
    const snapshot = persistedDomainSchema.parse(createDefaultSnapshot())
    expect(snapshot.schemaVersion).toBe(1)
    expect(snapshot.categories.map(({ id }) => id)).toEqual([
      "entertainment",
      "music",
      "productivity",
      "ai-tools",
      "development",
      "infrastructure",
      "education",
      "gaming",
      "lifestyle",
      "other",
    ])
    expect(snapshot.subscriptions).toEqual([])
    expect(snapshot.settings).toEqual({
      baseCurrency: "IDR",
      exchangeRates: {},
    })
  })

  it("rejects duplicate IDs, dangling categories, and backwards timestamps", () => {
    const defaults = createDefaultSnapshot()
    const valid = { ...defaults, subscriptions: [subscription()] }
    expect(persistedDomainSchema.safeParse(valid).success).toBe(true)
    expect(
      persistedDomainSchema.safeParse({
        ...valid,
        subscriptions: [subscription(), subscription()],
      }).success,
    ).toBe(false)
    expect(
      persistedDomainSchema.safeParse({
        ...valid,
        categories: [...defaults.categories, defaults.categories[0]],
      }).success,
    ).toBe(false)
    expect(
      persistedDomainSchema.safeParse({
        ...valid,
        subscriptions: [subscription({ categoryId: "unknown" })],
      }).success,
    ).toBe(false)
    expect(
      persistedDomainSchema.safeParse({
        ...valid,
        subscriptions: [
          subscription({ updatedAt: "2024-01-01T00:00:00.000Z" }),
        ],
      }).success,
    ).toBe(false)
  })

  it.each(["NaN", "Infinity", "-1", "1e3", "0", "0.000", "1.0000000000001"])(
    "rejects the rate %s",
    (value) => {
      expect(exchangeRateSchema.safeParse(value).success).toBe(false)
    },
  )

  it("rejects self-rates and unsupported currencies in persisted settings", () => {
    const defaults = createDefaultSnapshot()
    for (const exchangeRates of [{ IDR: "1" }, { ZZZ: "8" }]) {
      expect(
        persistedDomainSchema.safeParse({
          ...defaults,
          settings: { baseCurrency: "IDR", exchangeRates },
        }).success,
      ).toBe(false)
    }
  })

  it("canonicalizes UUIDs and rejects snapshots containing differently cased copies of one ID", () => {
    const id = "abcd0000-0000-4000-8000-000000000001"
    const initial = createDefaultSnapshot()
    const options = {
      ...initial,
      subscriptions: [subscription({ id: id.toUpperCase() })],
    }
    expect(persistedDomainSchema.parse(options).subscriptions[0].id).toBe(id)
    expect(
      persistedDomainSchema.safeParse({
        ...initial,
        subscriptions: [
          subscription({ id }),
          subscription({ id: id.toUpperCase() }),
        ],
      }).success,
    ).toBe(false)
  })

  it("rejects recognizable card numbers in category names and timestamps below millisecond precision", () => {
    const initial = createDefaultSnapshot()
    const category = {
      ...initial.categories[0],
      name: "Card 4111 1111 1111 1111",
    }
    expect(
      persistedDomainSchema.safeParse({ ...initial, categories: [category] })
        .success,
    ).toBe(false)
    const record = subscription({
      createdAt: "2024-01-31T00:00:00.0009Z",
      updatedAt: "2024-01-31T00:00:00.0001Z",
    })
    expect(
      persistedDomainSchema.safeParse({ ...initial, subscriptions: [record] })
        .success,
    ).toBe(false)
  })
})

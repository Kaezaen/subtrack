import { describe, expect, it } from "vitest"
import { createDefaultSnapshot } from "@/domain/defaults"
import { firstId, secondId, subscription } from "./domain/fixtures"
import {
  defaultFilters,
  getSubscriptionRows,
  parsePrice,
  priceInputValue,
  subscriptionPreview,
} from "@/features/subscriptions/subscription-model"

describe("subscription form amounts and previews", () => {
  it("round-trips exact major-unit text within the domain limits", () => {
    expect(parsePrice("20.99", "USD")).toEqual({ amountMinor: 2099 })
    expect(parsePrice("59900", "IDR")).toEqual({ amountMinor: 5990000 })
    expect(parsePrice("1500", "JPY")).toEqual({ amountMinor: 1500 })
    expect(priceInputValue(Number.MAX_SAFE_INTEGER, "USD")).toBe(
      "90071992547409.91",
    )
    expect(parsePrice("90071992547409.91", "USD")).toEqual({
      amountMinor: Number.MAX_SAFE_INTEGER,
    })
  })

  it.each([
    ["20.999", "USD"],
    ["1.50", "JPY"],
    ["1e2", "IDR"],
    ["-1", "USD"],
    ["90071992547409.92", "USD"],
    ["", "IDR"],
  ] as const)("rejects %s for %s without rounding", (price, currency) =>
    expect(parsePrice(price, currency)).toHaveProperty("error"),
  )

  it("previews the original currency and the recurring anchor without a stored record", () => {
    expect(
      subscriptionPreview(
        {
          amountMinor: 2099,
          billingFrequency: "monthly",
          firstBillingDate: "2024-01-31",
          status: "active",
        },
        "2024-02-01",
      ),
    ).toEqual({ monthly: 2099n, annual: 25188n, nextBillingDate: "2024-02-29" })
    expect(
      subscriptionPreview(
        {
          amountMinor: 1000,
          billingFrequency: "monthly",
          firstBillingDate: "2024-01-31",
          status: "paused",
        },
        "2024-02-01",
      ),
    ).toBeNull()
  })
})

describe("subscription list ordering and filtering", () => {
  const categories = createDefaultSnapshot().categories
  const records = [
    subscription({
      id: firstId,
      name: "Sketch",
      amountMinor: 1000,
      currency: "USD",
      paymentMethod: "Travel Visa",
    }),
    subscription({
      id: secondId,
      name: "Music",
      amountMinor: 100,
      categoryId: "music",
      currency: "IDR",
      billingFrequency: "weekly",
    }),
    subscription({
      id: "third",
      name: "Archive",
      amountMinor: 800,
      currency: "JPY",
      status: "paused",
    }),
  ]

  it("combines case-insensitive search with status, frequency, and category filters", () => {
    const filters = {
      ...defaultFilters,
      query: "vIsA",
      status: "active",
      frequency: "monthly",
      category: "productivity",
    }
    const settings = createDefaultSnapshot().settings
    expect(
      getSubscriptionRows(
        records,
        categories,
        settings,
        filters,
        "2024-02-01",
      ).map(({ record }) => record.name),
    ).toEqual(["Sketch"])
    expect(
      getSubscriptionRows(
        records,
        categories,
        settings,
        { ...filters, frequency: "weekly" },
        "2024-02-01",
      ),
    ).toEqual([])
    expect(
      getSubscriptionRows(
        records,
        categories,
        settings,
        { ...defaultFilters, query: "productivity" },
        "2024-02-01",
      ),
    ).toHaveLength(2)
  })

  it("compares exact normalized costs, and puts missing rates and inactive entries last", () => {
    const filters = { ...defaultFilters, sort: "cost-high" as const }
    const settings = createDefaultSnapshot().settings
    const missing = getSubscriptionRows(
      records,
      categories,
      settings,
      filters,
      "2024-02-01",
    )
    expect(missing.map(({ record }) => record.name)).toEqual([
      "Music",
      "Sketch",
      "Archive",
    ])
    expect(missing[1].missingRate).toBe(true)
    expect(missing[2].nextBillingDate).toBeNull()
    const converted = getSubscriptionRows(
      records,
      categories,
      { ...settings, exchangeRates: { USD: "16000" } },
      filters,
      "2024-02-01",
    )
    expect(converted.map(({ record }) => record.name)).toEqual([
      "Sketch",
      "Music",
      "Archive",
    ])
  })
})

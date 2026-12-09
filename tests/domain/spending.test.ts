import { describe, expect, it } from "vitest"
import { getBillingOccurrences } from "@/domain/billing"
import {
  getMostExpensiveSubscriptions,
  getSpendingByBillingFrequency,
  getSpendingByCategory,
  getSpendingSummary,
  getUpcomingSpending,
  totalScheduledPayments,
} from "@/domain/spending"
import { firstId, secondId, subscription } from "./fixtures"

const inUsd = { baseCurrency: "USD", exchangeRates: {} } as const
const inIdr = { baseCurrency: "IDR", exchangeRates: {} } as const
const thirdId = "00000000-0000-4000-8000-000000000003"
const fourthId = "00000000-0000-4000-8000-000000000004"

describe("spending aggregation", () => {
  it("rounds only the final normalized amount and includes future active records", () => {
    const first = subscription({
      currency: "IDR",
      amountMinor: 6,
      billingFrequency: "yearly",
      firstBillingDate: "2050-01-01",
    })
    const second = { ...first, id: secondId }
    const paused = { ...first, id: thirdId, status: "paused" } as const
    const cancelled = { ...first, id: fourthId, status: "cancelled" } as const

    const summary = getSpendingSummary(
      [first, second, paused, cancelled],
      inIdr,
    )
    expect(summary).toEqual({
      activeSubscriptionCount: 2,
      monthly: {
        currency: "IDR",
        amountMinor: 1n,
        complete: true,
        unconverted: [],
      },
      annual: {
        currency: "IDR",
        amountMinor: 12n,
        complete: true,
        unconverted: [],
      },
    })
  })

  it("preserves all missing currencies and distinguishes partial totals, unknown totals, and no records", () => {
    const usd = subscription({ amountMinor: 1000 })
    const eur = subscription({
      id: secondId,
      currency: "EUR",
      amountMinor: 700,
    })
    const idr = subscription({
      id: thirdId,
      currency: "IDR",
      amountMinor: 1000,
    })
    expect(getSpendingSummary([usd, eur, idr], inIdr).monthly).toEqual({
      amountMinor: 1000n,
      currency: "IDR",
      complete: false,
      unconverted: [
        { currency: "EUR", amountMinor: 700n },
        { currency: "USD", amountMinor: 1000n },
      ],
    })
    expect(getSpendingSummary([usd], inIdr).monthly.amountMinor).toBeNull()
    expect(getSpendingSummary([], inIdr).monthly).toEqual({
      currency: "IDR",
      amountMinor: 0n,
      complete: true,
      unconverted: [],
    })
  })

  it("does not round each scheduled conversion before adding it", () => {
    const first = subscription({
      currency: "USD",
      amountMinor: 1,
      firstBillingDate: "2024-01-01",
    })
    const second = { ...first, id: secondId }
    const settings = { ...inIdr, exchangeRates: { USD: "0.5" } }
    const spending = getUpcomingSpending(
      [first, second],
      "2024-01-01",
      7,
      settings,
    )

    expect(
      spending.occurrences.map(({ subscriptionId }) => subscriptionId),
    ).toEqual([firstId, secondId])
    expect(spending.total.amountMinor).toBe(1n)
  })

  it("keeps monthly scheduled payments separate from 52-week estimates", () => {
    const weekly = subscription({
      amountMinor: 100,
      billingFrequency: "weekly",
      firstBillingDate: "2024-01-01",
    })
    const actual = totalScheduledPayments(
      getBillingOccurrences(weekly, "2024-01-01", "2024-01-31"),
      inUsd,
    )
    expect(actual.amountMinor).toBe(500n)
    expect(getSpendingSummary([weekly], inUsd).monthly.amountMinor).toBe(433n)
    expect(getSpendingSummary([weekly], inUsd).annual.amountMinor).toBe(5200n)
    expect(
      getBillingOccurrences(weekly, "2024-01-01", "2024-12-31"),
    ).toHaveLength(53)
  })

  it("groups active subscriptions by category and billing frequency with deterministic ordering", () => {
    const records = [
      subscription({ amountMinor: 100, billingFrequency: "weekly" }),
      subscription({
        id: secondId,
        categoryId: "music",
        amountMinor: 350,
        billingFrequency: "quarterly",
      }),
      subscription({
        id: thirdId,
        categoryId: "music",
        amountMinor: 7500,
        status: "paused",
      }),
    ]
    const byCategory = getSpendingByCategory(records, inUsd)
    const byFrequency = getSpendingByBillingFrequency(records, inUsd)
    expect(
      byCategory.map(({ categoryId, activeSubscriptionCount, annual }) => [
        categoryId,
        activeSubscriptionCount,
        annual.amountMinor,
      ]),
    ).toEqual([
      ["music", 1, 1400n],
      ["productivity", 1, 5200n],
    ])
    expect(
      byFrequency.map(({ billingFrequency, activeSubscriptionCount }) => [
        billingFrequency,
        activeSubscriptionCount,
      ]),
    ).toEqual([
      ["weekly", 1],
      ["quarterly", 1],
    ])
  })

  it("ranks by exact normalized cost, uses ID for ties, and reports records without rates", () => {
    const records = [
      subscription({ id: thirdId, amountMinor: 7, billingFrequency: "yearly" }),
      subscription({
        id: secondId,
        amountMinor: 7,
        billingFrequency: "yearly",
      }),
      subscription({ id: firstId, amountMinor: 6, billingFrequency: "yearly" }),
      subscription({ id: fourthId, amountMinor: 1000, currency: "EUR" }),
    ]
    const ranking = getMostExpensiveSubscriptions(records, inUsd)
    expect(
      ranking.entries.map(({ subscriptionId, amountMinor }) => [
        subscriptionId,
        amountMinor,
      ]),
    ).toEqual([
      [secondId, 1n],
      [thirdId, 1n],
      [firstId, 1n],
    ])
    expect(
      ranking.unconverted.map(({ subscriptionId, currency }) => [
        subscriptionId,
        currency,
      ]),
    ).toEqual([[fourthId, "EUR"]])
  })
})

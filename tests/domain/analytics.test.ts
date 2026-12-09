import { describe, expect, it } from "vitest"
import {
  getRecurringSpendingReport,
  getScheduledSpendingProjection,
  getSpendingInsights,
} from "@/domain/spending"
import { firstId, secondId, subscription } from "./fixtures"

const inUsd = { baseCurrency: "USD", exchangeRates: {} } as const
const thirdId = "00000000-0000-4000-8000-000000000003"
const fourthId = "00000000-0000-4000-8000-000000000004"
const fifthId = "00000000-0000-4000-8000-000000000005"
const sixthId = "00000000-0000-4000-8000-000000000006"

describe("recurring spending report", () => {
  it("reconciles category amounts to the rounded summary with a stable tie-breaker", () => {
    const report = getRecurringSpendingReport(
      [
        subscription({ amountMinor: 6, billingFrequency: "yearly" }),
        subscription({
          id: secondId,
          amountMinor: 6,
          billingFrequency: "yearly",
          categoryId: "music",
        }),
      ],
      inUsd,
    )

    expect(report.summary.monthly.amountMinor).toBe(1n)
    expect(
      report.categories.map(({ categoryId, monthly, annual, shareTenths }) => [
        categoryId,
        monthly.amountMinor,
        annual.amountMinor,
        shareTenths,
      ]),
    ).toEqual([
      ["music", 1n, 6n, 500],
      ["productivity", 0n, 6n, 500],
    ])
    expect(
      report.categories.map(({ exactKnownAnnual }) => exactKnownAnnual),
    ).toEqual([
      { numerator: 6n, denominator: 1n },
      { numerator: 6n, denominator: 1n },
    ])
  })

  it("ranks active records by exact normalized base cost and measures shares of known spending", () => {
    const report = getRecurringSpendingReport(
      [
        subscription({
          id: thirdId,
          currency: "EUR",
          amountMinor: 600,
          billingFrequency: "quarterly",
        }),
        subscription({
          id: secondId,
          amountMinor: 4800,
          billingFrequency: "yearly",
        }),
        subscription({ amountMinor: 100, billingFrequency: "weekly" }),
        subscription({
          id: fourthId,
          currency: "GBP",
          amountMinor: 700,
        }),
        subscription({ id: fifthId, status: "paused" }),
      ],
      { ...inUsd, exchangeRates: { EUR: "2" } },
    )

    expect(report.summary.activeSubscriptionCount).toBe(4)
    expect(report.summary.monthly).toEqual({
      currency: "USD",
      amountMinor: 1233n,
      complete: false,
      unconverted: [{ currency: "GBP", amountMinor: 700n }],
    })
    expect(report.ranking.unconverted).toEqual([
      { subscriptionId: fourthId, currency: "GBP", amountMinor: 700n },
    ])
    expect(
      report.ranking.entries.map(
        ({ subscriptionId, amountMinor, shareTenths }) => [
          subscriptionId,
          amountMinor,
          shareTenths,
        ],
      ),
    ).toEqual([
      [firstId, 433n, 351],
      [secondId, 400n, 324],
      [thirdId, 400n, 324],
    ])
  })

  it("counts all frequencies and reconciles annual conversion fractions across them", () => {
    const report = getRecurringSpendingReport(
      [
        subscription({ amountMinor: 0, billingFrequency: "weekly" }),
        subscription({
          id: secondId,
          currency: "EUR",
          amountMinor: 1,
          billingFrequency: "yearly",
        }),
        subscription({
          id: thirdId,
          currency: "GBP",
          amountMinor: 1,
          billingFrequency: "quarterly",
        }),
        subscription({ id: fourthId, status: "cancelled" }),
      ],
      { ...inUsd, exchangeRates: { EUR: "0.5", GBP: "0.15" } },
    )

    expect(report.summary.annual.amountMinor).toBe(1n)
    expect(report.summary.monthly.amountMinor).toBe(0n)
    expect(
      report.frequencies.map(
        ({
          billingFrequency,
          activeSubscriptionCount,
          annual,
          shareTenths,
        }) => [
          billingFrequency,
          activeSubscriptionCount,
          annual.amountMinor,
          shareTenths,
        ],
      ),
    ).toEqual([
      ["weekly", 1, 0n, 0],
      ["monthly", 0, 0n, 0],
      ["quarterly", 1, 1n, 545],
      ["yearly", 1, 0n, 455],
    ])
  })

  it("distinguishes known zero from unavailable spending without a percentage denominator", () => {
    const zero = subscription({ amountMinor: 0 })
    const missing = subscription({
      id: secondId,
      categoryId: "music",
      currency: "EUR",
      amountMinor: 150,
    })
    const mixed = getRecurringSpendingReport([zero, missing], inUsd)
    const unavailable = getRecurringSpendingReport([missing], inUsd)

    expect(mixed.summary.monthly).toEqual({
      currency: "USD",
      amountMinor: 0n,
      complete: false,
      unconverted: [{ currency: "EUR", amountMinor: 150n }],
    })
    expect(
      mixed.categories.map(({ monthly, shareTenths }) => [
        monthly.amountMinor,
        shareTenths,
      ]),
    ).toEqual([
      [null, null],
      [0n, null],
    ])
    expect(mixed.ranking.entries[0]).toMatchObject({
      amountMinor: 0n,
      shareTenths: null,
    })
    expect(unavailable.summary.activeSubscriptionCount).toBe(1)
    expect(unavailable.summary.monthly.amountMinor).toBeNull()
    expect(unavailable.ranking.entries).toEqual([])
  })
})

describe("scheduled spending projection", () => {
  it("starts from today and counts anchored occurrences across year-end and leap day", () => {
    const records = [
      subscription({
        amountMinor: 100,
        billingFrequency: "weekly",
        firstBillingDate: "2023-12-24",
      }),
      subscription({
        id: secondId,
        amountMinor: 200,
        firstBillingDate: "2023-10-31",
      }),
      subscription({
        id: thirdId,
        amountMinor: 900,
        billingFrequency: "quarterly",
        firstBillingDate: "2023-08-31",
      }),
      subscription({
        id: fourthId,
        amountMinor: 1200,
        billingFrequency: "yearly",
        firstBillingDate: "2020-02-29",
      }),
      subscription({
        id: fifthId,
        amountMinor: 800,
        status: "paused",
        firstBillingDate: "2024-01-01",
      }),
      subscription({
        id: sixthId,
        amountMinor: 800,
        firstBillingDate: "2024-03-01",
      }),
    ]

    const projection = getScheduledSpendingProjection(
      records,
      "2023-12-31",
      3,
      inUsd,
    )

    expect(
      projection.map(
        ({ month, start, end, partial, occurrenceCount, total }) => [
          month,
          start,
          end,
          partial,
          occurrenceCount,
          total.amountMinor,
        ],
      ),
    ).toEqual([
      ["2023-12", "2023-12-31", "2023-12-31", true, 2, 300n],
      ["2024-01", "2024-01-01", "2024-01-31", false, 5, 600n],
      ["2024-02", "2024-02-01", "2024-02-29", false, 7, 2700n],
    ])
  })

  it.each([
    [3, "2025-01", 0],
    [6, "2025-04", 1],
    [12, "2025-10", 1],
  ] as const)(
    "projects %i inclusive calendar months",
    (months, lastMonth, occurrences) => {
      const future = subscription({
        firstBillingDate: "2025-04-30",
        billingFrequency: "yearly",
      })
      const projection = getScheduledSpendingProjection(
        [future],
        "2024-11-01",
        months,
        inUsd,
      )

      expect(projection).toHaveLength(months)
      expect(projection[0]).toMatchObject({
        month: "2024-11",
        start: "2024-11-01",
        end: "2024-11-30",
        partial: false,
        occurrenceCount: 0,
        total: { amountMinor: 0n, complete: true },
      })
      expect(projection.at(-1)?.month).toBe(lastMonth)
      expect(
        projection.reduce((count, month) => count + month.occurrenceCount, 0),
      ).toBe(occurrences)
    },
  )

  it("sums exact conversions by month while retaining native unavailable spending and occurrence counts", () => {
    const converted = subscription({
      currency: "EUR",
      amountMinor: 1,
      firstBillingDate: "2024-04-30",
    })
    const missing = subscription({
      id: thirdId,
      currency: "GBP",
      amountMinor: 700,
      firstBillingDate: "2024-04-30",
    })
    const settings = { ...inUsd, exchangeRates: { EUR: "0.5" } }
    const [mixed] = getScheduledSpendingProjection(
      [converted, { ...converted, id: secondId }, missing],
      "2024-04-30",
      3,
      settings,
    )
    const [unavailable] = getScheduledSpendingProjection(
      [missing],
      "2024-04-30",
      3,
      settings,
    )

    expect(mixed.occurrenceCount).toBe(3)
    expect(mixed.total).toEqual({
      currency: "USD",
      complete: false,
      amountMinor: 1n,
      unconverted: [{ currency: "GBP", amountMinor: 700n }],
    })
    expect(unavailable.occurrenceCount).toBe(1)
    expect(unavailable.total.amountMinor).toBeNull()
  })

  it("clips the horizon at the final supported billing date", () => {
    const last = subscription({
      firstBillingDate: "9999-12-31",
      billingFrequency: "weekly",
    })
    const projection = getScheduledSpendingProjection(
      [last],
      "9999-11-30",
      12,
      inUsd,
    )

    expect(projection.map(({ month }) => month)).toEqual(["9999-11", "9999-12"])
    expect(projection[1]).toMatchObject({
      start: "9999-12-01",
      end: "9999-12-31",
      partial: false,
      occurrenceCount: 1,
      total: { amountMinor: 2099n, complete: true },
    })
  })
})

describe("spending insights", () => {
  it("identifies unique recurring and scheduled spending leaders", () => {
    const records = [
      subscription({ amountMinor: 100, firstBillingDate: "2024-01-31" }),
      subscription({
        id: secondId,
        categoryId: "music",
        amountMinor: 2400,
        billingFrequency: "yearly",
        firstBillingDate: "2024-03-31",
      }),
    ]
    const report = getRecurringSpendingReport(records, inUsd)
    const projection = getScheduledSpendingProjection(
      records,
      "2024-01-01",
      3,
      inUsd,
    )

    expect(getSpendingInsights(report, projection)).toEqual({
      largestCategoryId: "music",
      largestSubscriptionId: secondId,
      peakMonth: "2024-03",
    })
  })

  it("keeps an exact ranking winner when displayed cost and category shares tie", () => {
    const records = [
      subscription({ amountMinor: 12_000_000, billingFrequency: "yearly" }),
      subscription({
        id: secondId,
        categoryId: "music",
        amountMinor: 12_000_001,
        billingFrequency: "yearly",
      }),
    ]
    const report = getRecurringSpendingReport(records, inUsd)
    const projection = getScheduledSpendingProjection(
      records,
      "2024-01-01",
      3,
      inUsd,
    )

    expect(
      report.ranking.entries.map(({ amountMinor }) => amountMinor),
    ).toEqual([1_000_000n, 1_000_000n])
    expect(getSpendingInsights(report, projection)).toEqual({
      largestCategoryId: null,
      largestSubscriptionId: secondId,
      peakMonth: "2024-01",
    })
  })

  it("omits a monthly-cost insight when the leading subscription rounds to zero", () => {
    const records = [
      subscription({ amountMinor: 5, billingFrequency: "yearly" }),
      subscription({
        id: secondId,
        amountMinor: 4,
        billingFrequency: "yearly",
      }),
    ]
    const report = getRecurringSpendingReport(records, inUsd)

    expect(report.summary.monthly.amountMinor).toBe(1n)
    expect(getSpendingInsights(report, []).largestSubscriptionId).toBeNull()
  })

  it.each([
    ["zero spending", [subscription({ amountMinor: 0 })]],
    [
      "ties",
      [
        subscription({ amountMinor: 100 }),
        subscription({ id: secondId, amountMinor: 100, categoryId: "music" }),
      ],
    ],
    [
      "missing rates",
      [
        subscription({ amountMinor: 2400, billingFrequency: "yearly" }),
        subscription({
          id: secondId,
          currency: "EUR",
          categoryId: "music",
          amountMinor: 100,
          firstBillingDate: "2024-02-01",
        }),
      ],
    ],
  ] as const)(
    "suppresses unsupported prominence claims with %s",
    (_, records) => {
      const report = getRecurringSpendingReport(records, inUsd)
      const projection = getScheduledSpendingProjection(
        records,
        "2024-01-01",
        3,
        inUsd,
      )

      expect(getSpendingInsights(report, projection)).toEqual({
        largestCategoryId: null,
        largestSubscriptionId: null,
        peakMonth: null,
      })
    },
  )
})

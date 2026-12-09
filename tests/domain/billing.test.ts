import { describe, expect, it } from "vitest"
import {
  getBillingOccurrences,
  getDaysUntilNextPayment,
  getNextBillingOccurrence,
  getUpcomingPayments,
  isDueToday,
} from "@/domain/billing"
import { billingDateSchema } from "@/domain/schemas"
import { firstId, secondId, subscription } from "./fixtures"

describe("recurring billing", () => {
  it.each([
    ["weekly", "2024-01-31", "2024-02-01", "2024-02-07"],
    ["monthly", "2023-01-31", "2023-02-01", "2023-02-28"],
    ["monthly", "2024-01-31", "2024-02-01", "2024-02-29"],
    ["monthly", "2024-01-31", "2024-03-01", "2024-03-31"],
    ["quarterly", "2024-01-31", "2024-02-01", "2024-04-30"],
    ["quarterly", "2024-01-31", "2024-05-01", "2024-07-31"],
    ["yearly", "2020-02-29", "2023-01-01", "2023-02-28"],
    ["yearly", "2020-02-29", "2024-01-01", "2024-02-29"],
    ["yearly", "2096-02-29", "2100-01-01", "2100-02-28"],
  ] as const)(
    "derives the next %s date from %s at %s",
    (billingFrequency, firstBillingDate, reference, expected) => {
      const record = subscription({ billingFrequency, firstBillingDate })
      expect(getNextBillingOccurrence(record, reference)?.date).toBe(expected)
    },
  )

  it("includes both range boundaries and retains weekly occurrences", () => {
    const weekly = subscription({
      billingFrequency: "weekly",
      firstBillingDate: "2024-03-03",
    })
    expect(
      getBillingOccurrences(weekly, "2024-03-10", "2024-03-31").map(
        ({ date }) => date,
      ),
    ).toEqual(["2024-03-10", "2024-03-17", "2024-03-24", "2024-03-31"])
    expect(isDueToday(weekly, "2024-03-10")).toBe(true)
    expect(getDaysUntilNextPayment(weekly, "2024-03-09")).toBe(1)
    expect(getDaysUntilNextPayment(weekly, "2024-03-10")).toBe(0)
  })

  it("includes today, excludes today plus the window size, and sorts by date and ID", () => {
    const weekly = subscription({
      id: firstId,
      billingFrequency: "weekly",
      firstBillingDate: "2024-03-03",
    })
    const monthly = subscription({
      id: secondId,
      firstBillingDate: "2024-03-03",
    })
    const records = [monthly, weekly]
    const seven = getUpcomingPayments(records, "2024-03-03", 7)
    const thirty = getUpcomingPayments(records, "2024-03-03", 30)

    expect(
      seven.map(({ subscriptionId, date }) => [subscriptionId, date]),
    ).toEqual([
      [firstId, "2024-03-03"],
      [secondId, "2024-03-03"],
    ])
    expect(thirty.map(({ date }) => date)).toEqual([
      "2024-03-03",
      "2024-03-03",
      "2024-03-10",
      "2024-03-17",
      "2024-03-24",
      "2024-03-31",
    ])
    const atBoundaries = [
      "2024-03-09",
      "2024-03-10",
      "2024-04-01",
      "2024-04-02",
    ].map((firstBillingDate) =>
      subscription({ firstBillingDate, billingFrequency: "yearly" }),
    )
    expect(
      getUpcomingPayments(atBoundaries, "2024-03-03", 7).map(
        ({ date }) => date,
      ),
    ).toEqual(["2024-03-09"])
    expect(
      getUpcomingPayments(atBoundaries, "2024-03-03", 30).map(
        ({ date }) => date,
      ),
    ).toEqual(["2024-03-09", "2024-03-10", "2024-04-01"])
  })

  it("never schedules before the first billing date and retains the anchor after reactivation", () => {
    const record = subscription({
      status: "paused",
      firstBillingDate: "2024-03-31",
    })
    expect(getNextBillingOccurrence(record, "2024-01-01")).toBeNull()
    expect(getDaysUntilNextPayment(record, "2024-03-31")).toBeNull()
    expect(
      getUpcomingPayments(
        [{ ...record, status: "cancelled" }],
        "2024-03-31",
        30,
      ),
    ).toEqual([])
    const reactivated = { ...record, status: "active" } as const
    expect(
      getBillingOccurrences(reactivated, "2024-01-01", "2024-03-30"),
    ).toEqual([])
    expect(getNextBillingOccurrence(reactivated, "2024-02-01")?.date).toBe(
      "2024-03-31",
    )
    expect(getNextBillingOccurrence(reactivated, "2024-05-01")?.date).toBe(
      "2024-05-31",
    )
  })

  it("counts local calendar days across DST and skipped historical dates", () => {
    const record = subscription({
      billingFrequency: "weekly",
      firstBillingDate: "2024-03-09",
    })
    expect(getDaysUntilNextPayment(record, "2024-03-10")).toBe(6)
    expect(getDaysUntilNextPayment(record, "2024-03-11")).toBe(5)
    const skippedDate = subscription({ firstBillingDate: "2011-12-30" })
    expect(getNextBillingOccurrence(skippedDate, "2011-12-29")?.date).toBe(
      "2011-12-30",
    )
    expect(getDaysUntilNextPayment(skippedDate, "2011-12-29")).toBe(1)
  })

  it("rejects reversed and excessive ranges and stops at the supported date ceiling", () => {
    expect(() =>
      getBillingOccurrences(subscription(), "2024-01-01", "2050-01-01"),
    ).toThrow(RangeError)
    expect(() =>
      getBillingOccurrences(subscription(), "2024-02-01", "2024-01-01"),
    ).toThrow(RangeError)
    const record = subscription({
      firstBillingDate: "9999-12-31",
      billingFrequency: "weekly",
    })
    expect(
      getUpcomingPayments([record], "9999-12-31", 30).map(({ date }) => date),
    ).toEqual(["9999-12-31"])
    expect(
      getNextBillingOccurrence(
        { ...record, firstBillingDate: "9999-12-28" },
        "9999-12-31",
      ),
    ).toBeNull()
  })

  it("preserves monthly anchors and ordered valid dates over a fixed grid of calendar cases", () => {
    for (const year of [1899, 1900, 1999, 2000, 2023, 2024, 2099, 2100]) {
      for (let month = 1; month <= 12; month++) {
        const monthLabel = String(month).padStart(2, "0")
        for (const day of [28, 29, 30, 31]) {
          const anchor = year + "-" + monthLabel + "-" + day
          if (!billingDateSchema.safeParse(anchor).success) continue
          const dates = getBillingOccurrences(
            subscription({ firstBillingDate: anchor }),
            anchor,
            year + 1 + "-" + monthLabel + "-01",
          ).map(({ date }) => date)
          expect(dates[0]).toBe(anchor)
          expect(dates).toHaveLength(12)
          for (const [index, date] of dates.entries()) {
            expect(billingDateSchema.safeParse(date).success).toBe(true)
            expect(date >= anchor).toBe(true)
            if (index > 0) expect(date > dates[index - 1]).toBe(true)
            const monthEnd = new Date(
              Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0),
            ).getUTCDate()
            expect(Number(date.slice(8))).toBe(Math.min(day, monthEnd))
          }
        }
      }
    }
  })
})

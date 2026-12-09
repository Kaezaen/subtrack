import { describe, expect, it } from "vitest"
import {
  getCalendarMonth,
  getCalendarOccurrences,
  getWeekdayOffset,
  shiftCalendarDate,
} from "@/domain/calendar"
import { createDefaultSnapshot } from "@/domain/defaults"
import {
  getScheduledSpendingProjection,
  totalScheduledPayments,
} from "@/domain/spending"
import { firstId, secondId, subscription } from "./domain/fixtures"

describe("calendar dates", () => {
  it("aligns leap-year February to either configured week start", () => {
    const sunday = getCalendarMonth("2028-02-10", "sunday")
    const monday = getCalendarMonth("2028-02-10", "monday")

    expect(sunday.start).toBe("2028-02-01")
    expect(sunday.end).toBe("2028-02-29")
    expect(sunday.weeks[0]).toEqual([
      "2028-01-30",
      "2028-01-31",
      "2028-02-01",
      "2028-02-02",
      "2028-02-03",
      "2028-02-04",
      "2028-02-05",
    ])
    expect(monday.weeks[0][0]).toBe("2028-01-31")
    expect(getCalendarMonth("2100-02-01", "monday").end).toBe("2100-02-28")
  })

  it("moves over year boundaries and clamps the selected day in shorter months", () => {
    expect(shiftCalendarDate("2027-12-31", 1, "months")).toBe("2028-01-31")
    expect(shiftCalendarDate("2028-01-31", -1, "months")).toBe("2027-12-31")
    expect(shiftCalendarDate("2028-01-31", 1, "months")).toBe("2028-02-29")
    expect(shiftCalendarDate("2028-02-29", 12, "months")).toBe("2029-02-28")
    expect(shiftCalendarDate("0001-01-01", -1, "days")).toBeNull()
    expect(shiftCalendarDate("9999-12-31", 1, "days")).toBeNull()
    expect(getCalendarMonth("0001-01-01", "sunday").weeks[0][0]).toBeNull()
    expect(
      getCalendarMonth("9999-12-31", "monday").weeks.at(-1)?.at(-1),
    ).toBeNull()
  })

  it("represents each day exactly once over a Gregorian cycle for both week starts", () => {
    for (let year = 2000; year < 2400; year++) {
      for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
        const month = `${year}-${String(monthIndex + 1).padStart(2, "0")}`
        const firstDay = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay()
        const monthLength = new Date(
          Date.UTC(year, monthIndex + 1, 0),
        ).getUTCDate()

        for (const weekStart of ["sunday", "monday"] as const) {
          const { weeks, start } = getCalendarMonth(`${month}-01`, weekStart)
          const columns = weeks.flat()
          const startColumn = (firstDay + (weekStart === "sunday" ? 0 : 6)) % 7
          const actual = columns.filter((day) => day?.startsWith(month))
          const expected = Array.from(
            { length: monthLength },
            (_, day) => `${month}-${String(day + 1).padStart(2, "0")}`,
          )
          if (
            columns[startColumn] !== start ||
            getWeekdayOffset(start, weekStart) !== startColumn ||
            weeks.length !== Math.ceil((startColumn + monthLength) / 7) ||
            weeks.some((week) => week.length !== 7) ||
            actual.join(",") !== expected.join(",")
          ) {
            throw new Error(`Incorrect ${weekStart} calendar for ${month}`)
          }
        }
      }
    }
  })
})

describe("calendar occurrences", () => {
  const thirdId = "00000000-0000-4000-8000-000000000003"
  const fourthId = "00000000-0000-4000-8000-000000000004"
  const records = [
    subscription({
      id: fourthId,
      firstBillingDate: "2024-02-29",
      billingFrequency: "yearly",
    }),
    subscription({
      id: secondId,
      firstBillingDate: "2028-02-01",
      billingFrequency: "weekly",
      currency: "IDR",
      amountMinor: 10000,
    }),
    subscription({
      id: thirdId,
      firstBillingDate: "2027-11-30",
      billingFrequency: "quarterly",
    }),
    subscription({ id: firstId, firstBillingDate: "2027-12-31" }),
    subscription({ id: "inactive-paused", status: "paused" }),
    subscription({ id: "inactive-cancelled", status: "cancelled" }),
    subscription({ id: "future", firstBillingDate: "2028-03-01" }),
  ]

  it("orders all active recurrences by date and subscription ID", () => {
    const { start, end } = getCalendarMonth("2028-02-10", "sunday")
    const payments = getCalendarOccurrences(records, start, end)

    expect(
      payments.map(({ date, subscriptionId }) => [date, subscriptionId]),
    ).toEqual([
      ["2028-02-01", secondId],
      ["2028-02-08", secondId],
      ["2028-02-15", secondId],
      ["2028-02-22", secondId],
      ["2028-02-29", firstId],
      ["2028-02-29", secondId],
      ["2028-02-29", thirdId],
      ["2028-02-29", fourthId],
    ])
    expect(
      getCalendarOccurrences(records, "2028-03-01", "2028-03-31"),
    ).toContainEqual(
      expect.objectContaining({ date: "2028-03-31", subscriptionId: firstId }),
    )
  })

  it("preserves partial totals and matches a full Analytics projection month", () => {
    const settings = createDefaultSnapshot().settings
    const { start, end } = getCalendarMonth("2028-02-10", "sunday")
    const payments = getCalendarOccurrences(records, start, end)
    const total = totalScheduledPayments(payments, settings)

    expect(total).toMatchObject({
      complete: false,
      amountMinor: 50_000n,
      unconverted: [{ currency: "USD", amountMinor: 6_297n }],
    })
    expect(
      getScheduledSpendingProjection(records, start, 3, settings)[0],
    ).toMatchObject({
      occurrenceCount: payments.length,
      total,
    })
  })
})

import { describe, expect, it } from "vitest"
import { currencyCodes } from "@/domain/currencies"
import {
  calculateAnnualProjectedCost,
  calculateMonthlyNormalizedCost,
  convertMoney,
  formatMinorUnits,
  roundMinorUnits,
} from "@/domain/money"
import { subscription } from "./fixtures"

describe("exact monetary calculations", () => {
  it.each([
    ["weekly", 52000n, 4333n],
    ["monthly", 12000n, 1000n],
    ["quarterly", 4000n, 333n],
    ["yearly", 1000n, 83n],
  ] as const)(
    "normalizes a %s price of USD 10",
    (billingFrequency, annual, monthly) => {
      const record = subscription({ billingFrequency, amountMinor: 1000 })
      expect(roundMinorUnits(calculateAnnualProjectedCost(record))).toBe(annual)
      expect(roundMinorUnits(calculateMonthlyNormalizedCost(record))).toBe(
        monthly,
      )
    },
  )

  it("rounds half up at the output boundary", () => {
    const half = subscription({ billingFrequency: "yearly", amountMinor: 6 })
    expect(roundMinorUnits(calculateMonthlyNormalizedCost(half))).toBe(1n)
    expect(
      roundMinorUnits(
        calculateMonthlyNormalizedCost({ ...half, amountMinor: 5 }),
      ),
    ).toBe(0n)
  })

  it("excludes inactive records and considers future active records in the run-rate", () => {
    const record = subscription({
      amountMinor: 1234,
      firstBillingDate: "2050-01-01",
    })
    expect(roundMinorUnits(calculateMonthlyNormalizedCost(record))).toBe(1234n)
    for (const status of ["paused", "cancelled"] as const) {
      expect(
        roundMinorUnits(calculateAnnualProjectedCost({ ...record, status })),
      ).toBe(0n)
    }
  })

  it("converts USD and JPY minor units into two-digit IDR with an exact decimal rate", () => {
    const target = {
      baseCurrency: "IDR",
      exchangeRates: { USD: "16000.125", JPY: "101.25" },
    } as const
    expect(convertMoney(2099, "USD", target)).toEqual({
      status: "converted",
      currency: "IDR",
      amountMinor: 33584262n,
    })
    expect(convertMoney(1500, "JPY", target)).toEqual({
      status: "converted",
      currency: "IDR",
      amountMinor: 15187500n,
    })
    expect(convertMoney(0, "USD", target)).toEqual({
      status: "converted",
      currency: "IDR",
      amountMinor: 0n,
    })
  })

  it("reports missing conversions even when the source amount is zero", () => {
    const target = { baseCurrency: "IDR", exchangeRates: {} } as const
    expect(convertMoney(0, "USD", target)).toEqual({
      status: "missing-rate",
      sourceCurrency: "USD",
      targetCurrency: "IDR",
      amountMinor: 0,
    })
    expect(() =>
      convertMoney(100, "USD", {
        ...target,
        exchangeRates: { USD: "Infinity" },
      }),
    ).toThrow()
  })

  it("preserves the numeric ceiling in identity conversion and expands exact results safely", () => {
    const max = Number.MAX_SAFE_INTEGER
    expect(
      convertMoney(max, "IDR", { baseCurrency: "IDR", exchangeRates: {} }),
    ).toEqual({
      status: "converted",
      currency: "IDR",
      amountMinor: 9007199254740991n,
    })
    const record = subscription({
      billingFrequency: "weekly",
      amountMinor: max,
    })
    expect(roundMinorUnits(calculateAnnualProjectedCost(record))).toBe(
      468374361246531532n,
    )
    expect(() =>
      convertMoney(max + 1, "USD", { baseCurrency: "USD", exchangeRates: {} }),
    ).toThrow()
  })

  it("formats minor units using each currency precision and remains exact above the Number range", () => {
    expect(formatMinorUnits(2099, "USD", "en-US")).toBe("$20.99")
    expect(formatMinorUnits(5990000, "IDR", "en-US").replace(/\s/g, " ")).toBe(
      "IDR 59,900.00",
    )
    expect(formatMinorUnits(1500, "JPY", "en-US")).toBe("¥1,500")
    expect(formatMinorUnits(900719925474099199n, "USD", "en-US")).toBe(
      "$9,007,199,254,740,991.99",
    )
  })

  it("preserves exact identity across supported currencies and a reproducible range of safe integers", () => {
    const ceiling = BigInt(Number.MAX_SAFE_INTEGER)
    for (const currency of currencyCodes) {
      for (let index = 0n; index < 128n; index++) {
        const amount = (index * 7214735123456789n) % (ceiling + 1n)
        expect(
          convertMoney(Number(amount), currency, {
            baseCurrency: currency,
            exchangeRates: {},
          }),
        ).toEqual({ status: "converted", currency, amountMinor: amount })
      }
    }
  })
})

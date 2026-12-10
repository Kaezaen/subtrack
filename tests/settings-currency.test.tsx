import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { CurrencySettings } from "@/features/settings/currency-settings"
import { createDomainStore } from "@/state/domain-store"
import {
  firstId,
  firstTimestamp,
  sampleInput,
  secondId,
} from "./domain/fixtures"

function createSettingsStore() {
  const memory = new Map<string, string>()
  const ids = [firstId, secondId]
  const getStorage = () => ({
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value)
    },
  })
  const store = createDomainStore({
    getStorage,
    createId: () => ids.shift() ?? "",
    now: () => new Date(firstTimestamp),
  })
  return { store, getStorage, memory }
}

describe("currency and regional settings", () => {
  it("uses exact manual rates to fill active currency gaps and keeps inactive use visible", async () => {
    const { store, getStorage } = createSettingsStore()
    await store.getState().addSubscription(sampleInput)
    await store.getState().addSubscription({
      ...sampleInput,
      currency: "EUR",
      status: "paused",
    })
    render(<CurrencySettings store={store} />)
    fireEvent.click(
      screen.getByText("Exchange rates", { selector: "summary span" }),
    )

    const rates = screen.getByRole("region", { name: "Manual exchange rates" })
    const source = within(rates).getByRole("combobox", {
      name: "Source currency",
    })
    const rate = within(rates).getByRole("textbox", { name: "Exchange rate" })
    const save = within(rates).getByRole("button", { name: "Save rate" })
    expect(within(rates).getByText("USD rate missing")).toBeVisible()
    expect(within(rates).getByText("Inactive subscriptions only")).toBeVisible()
    expect(within(source).queryByRole("option", { name: /^IDR/ })).toBeNull()

    fireEvent.click(within(rates).getByRole("button", { name: "Add USD rate" }))
    expect(source).toHaveValue("USD")
    expect(rate).toHaveFocus()
    fireEvent.change(rate, { target: { value: "0" } })
    fireEvent.click(save)
    expect(rate).toHaveAccessibleDescription(/rate must be positive/i)
    expect(store.getState().data.settings.exchangeRates).toEqual({})

    fireEvent.change(rate, { target: { value: "16000.123456789012" } })
    fireEvent.click(save)
    expect(await within(rates).findByText("USD rate saved.")).toBeVisible()
    expect(
      within(rates).getByText("1 USD = 16000.123456789012 IDR"),
    ).toBeVisible()
    expect(within(rates).queryByText("USD rate missing")).toBeNull()

    fireEvent.click(
      within(rates).getByRole("button", { name: "Edit USD rate" }),
    )
    expect(rate).toHaveValue("16000.123456789012")
    fireEvent.change(rate, { target: { value: "0.000000000001" } })
    fireEvent.click(save)
    expect(
      await within(rates).findByText("1 USD = 0.000000000001 IDR"),
    ).toBeVisible()
    expect(
      createDomainStore({ getStorage }).getState().data.settings.exchangeRates,
    ).toEqual({
      USD: "0.000000000001",
    })

    fireEvent.click(
      within(rates).getByRole("button", { name: "Remove USD rate" }),
    )
    expect(await within(rates).findByText("USD rate removed.")).toBeVisible()
    expect(within(rates).getByText("USD rate missing")).toBeVisible()
    expect(
      createDomainStore({ getStorage }).getState().data.settings.exchangeRates,
    ).toEqual({})
  })
})

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import { createDefaultSnapshot } from "@/domain/defaults"
import { CalendarPage } from "@/features/calendar/calendar-page"
import { createDomainStore } from "@/state/domain-store"
import { firstId, secondId, subscription } from "./domain/fixtures"

function setup() {
  let raw = JSON.stringify({
    ...createDefaultSnapshot(),
    subscriptions: [
      subscription({
        id: firstId,
        name: "Studio Design",
        firstBillingDate: "2027-12-31",
        amountMinor: 2000,
      }),
      subscription({
        id: secondId,
        name: "Music Library",
        firstBillingDate: "2028-02-29",
        currency: "IDR",
        amountMinor: 10000,
      }),
    ],
  })
  const store = createDomainStore({
    getStorage: () => ({
      getItem: () => raw,
      setItem: (_, value) => {
        raw = value
      },
    }),
  })
  render(
    <MemoryRouter>
      <CalendarPage store={store} referenceDate="2028-02-29" />
    </MemoryRouter>,
  )
  return store
}

describe("Calendar route", () => {
  it("restores focus to the corresponding day after selecting an adjacent month", async () => {
    setup()
    const day = within(
      screen.getByRole("grid", { name: "February 2028" }),
    ).getByRole("button", { name: /March 1, 2028, adjacent month/ })
    day.focus()
    fireEvent.click(day)
    const nextMonth = screen.getByRole("grid", { name: "March 2028" })
    await waitFor(() =>
      expect(
        within(nextMonth).getByRole("button", {
          name: /March 1, 2028, 0 scheduled payments, selected/,
        }),
      ).toHaveFocus(),
    )
  })

  it("updates selected-day details and totals from the store, and reuses subscription details", async () => {
    const store = setup()
    const grid = screen.getByRole("grid", { name: "February 2028" })
    const today = within(grid).getByRole("button", {
      name: /February 29, 2028, 2 scheduled payments/,
    })
    expect(today).toHaveAttribute("aria-current", "date")
    expect(today.closest("[role=gridcell]")).toHaveAttribute(
      "aria-selected",
      "true",
    )
    const daily = screen.getByRole("region", { name: "Selected date" })
    expect(daily).toHaveTextContent("Tuesday, February 29")
    expect(grid.compareDocumentPosition(daily)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    const monthly = screen.getByRole("region", { name: "Scheduled this month" })
    expect(daily.compareDocumentPosition(monthly)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(within(monthly).getByText(/partial/i)).toBeVisible()
    expect(
      screen.getByRole("region", { name: "Upcoming payments" }),
    ).toBeVisible()
    expect(
      within(daily).getByText("IDR 100.00", { selector: "span" }),
    ).toBeVisible()
    expect(within(daily).getByText("Rate unavailable")).toBeVisible()
    await act(async () => {
      await store.getState().setExchangeRate("USD", "16000")
    })
    expect(
      within(daily).getByText("IDR 320,100.00", { selector: "span" }),
    ).toBeVisible()
    const trigger = within(daily).getByRole("button", {
      name: "View Studio Design details",
    })
    fireEvent.click(trigger)
    const sheet = await screen.findByRole("dialog", { name: "Studio Design" })
    expect(
      within(sheet).getByRole("link", { name: "Manage subscriptions" }),
    ).toHaveAttribute("href", "/subscriptions")
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }))
    await waitFor(() => expect(trigger).toHaveFocus())
    fireEvent.click(
      within(grid).getByRole("button", {
        name: /February 28, 2028, 0 scheduled payments/,
      }),
    )
    expect(
      within(daily).getByRole("heading", { name: "No scheduled payments" }),
    ).toBeVisible()
  })

  it("handles keyboard motion, year navigation, Today, and the selected week-start rule", async () => {
    const store = setup()
    const grid = screen.getByRole("grid")
    expect(within(grid).getAllByRole("columnheader")[0]).toHaveAccessibleName(
      "Sunday",
    )
    await act(async () => {
      await store.getState().updatePreferences({ weekStart: "monday" })
    })
    expect(within(grid).getAllByRole("columnheader")[0]).toHaveAccessibleName(
      "Monday",
    )
    const today = within(grid).getByRole("button", {
      name: /February 29, 2028/,
    })
    today.focus()
    fireEvent.keyDown(today, { key: "ArrowRight" })
    expect(screen.getByRole("heading", { name: "March 2028" })).toBeVisible()
    const march = within(grid).getByRole("button", { name: /March 1, 2028/ })
    await waitFor(() => expect(march).toHaveFocus())
    fireEvent.keyDown(screen.getByRole("button", { name: "Jump by year" }), {
      key: "ArrowDown",
    })
    fireEvent.click(await screen.findByRole("menuitem", { name: "Next year" }))
    expect(screen.getByRole("heading", { name: "March 2029" })).toBeVisible()
    fireEvent.click(screen.getByRole("button", { name: "Today" }))
    expect(screen.getByRole("heading", { name: "February 2028" })).toBeVisible()
  })
})

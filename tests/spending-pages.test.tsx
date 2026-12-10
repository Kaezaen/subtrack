import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { describe, expect, it } from "vitest"
import { AnalyticsPage } from "@/features/analytics/analytics-page"
import { OverviewPage } from "@/features/overview/overview-page"
import { createDomainStore } from "@/state/domain-store"
import { domainStorageKey } from "@/storage/domain-persistence"
import { firstId, secondId, firstTimestamp } from "./domain/fixtures"

const today = "2028-02-01"

function setup(path: "/" | "/analytics" = "/", saved?: string) {
  const ids = [firstId, secondId]
  const memory = new Map<string, string>()
  if (saved !== undefined) memory.set(domainStorageKey, saved)
  const store = createDomainStore({
    getStorage: () => ({
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => {
        memory.set(key, value)
      },
    }),
    createId: () => ids.shift() ?? "",
    now: () => new Date(firstTimestamp),
  })
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: <OverviewPage store={store} referenceDate={today} />,
      },
      {
        path: "/analytics",
        element: <AnalyticsPage store={store} referenceDate={today} />,
      },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return { store, router }
}

const price = {
  name: "Studio Weekly",
  amountMinor: 30000,
  currency: "IDR",
  firstBillingDate: today,
  billingFrequency: "weekly",
  categoryId: "productivity",
}

describe("spending pages follow the shared subscription store", () => {
  it("distinguishes inaccessible stored data from zero spending on both routes", async () => {
    const { router } = setup("/", "{malformed")
    expect(
      screen.getByRole("heading", { name: "Spending data unavailable" }),
    ).toBeVisible()
    expect(
      screen.queryByRole("heading", { name: "Monthly estimate" }),
    ).not.toBeInTheDocument()
    await act(() => router.navigate("/analytics"))
    expect(
      screen.getByRole("heading", { name: "Spending data unavailable" }),
    ).toBeVisible()
    expect(screen.queryByText("IDR 0.00")).not.toBeInTheDocument()
  })

  it("updates Overview estimates and scheduled totals after add, edit, pause, and remove", async () => {
    const { store } = setup()
    expect(
      screen.getByRole("heading", { name: "No subscriptions yet" }),
    ).toBeVisible()
    await act(async () => {
      await store.getState().addSubscription(price)
    })
    const snapshot = screen.getByRole("region", { name: "Monthly estimate" })
    const upcoming = screen.getByRole("region", { name: "Upcoming payments" })
    expect(within(snapshot).getByText("IDR 1,300.00")).toBeVisible()
    expect(within(snapshot).getByText("IDR 15,600.00")).toBeVisible()
    expect(within(snapshot).queryByText("IDR 300.00")).not.toBeInTheDocument()
    expect(within(upcoming).getByText("1 scheduled payment")).toBeVisible()
    const todayGroup = within(upcoming).getByRole("group", { name: /Today/ })
    expect(within(todayGroup).getByText("Studio Weekly")).toBeVisible()
    fireEvent.click(within(upcoming).getByRole("radio", { name: "30 days" }))
    expect(within(upcoming).getByText("5 scheduled payments")).toBeVisible()
    expect(
      within(upcoming).getByRole("group", { name: /in 7 days/ }),
    ).toBeVisible()
    await act(async () => {
      await store.getState().updateSubscription(firstId, { amountMinor: 60000 })
    })
    expect(within(snapshot).getByText("IDR 2,600.00")).toBeVisible()
    await act(async () => {
      await store.getState().changeSubscriptionStatus(firstId, "paused")
    })
    expect(
      screen.getByRole("heading", { name: "No active subscriptions" }),
    ).toBeVisible()
    expect(
      within(upcoming).getByRole("heading", { name: "No scheduled payments" }),
    ).toBeVisible()
    await act(async () => {
      await store.getState().deleteSubscription(firstId)
    })
    expect(
      screen.getByRole("heading", { name: "No subscriptions yet" }),
    ).toBeVisible()
  })

  it("keeps unavailable prices out of ranked values and reacts when a rate becomes available", async () => {
    const { store } = setup("/analytics")
    await act(async () => {
      await store.getState().addSubscription(price)
      await store.getState().addSubscription({
        ...price,
        currency: "USD",
        name: "Cloud Service",
        amountMinor: 500,
        billingFrequency: "monthly",
      })
    })
    const ranking = screen.getByRole("region", {
      name: "Most expensive subscriptions",
    })
    const projection = screen.getByRole("region", {
      name: "Scheduled spending",
    })
    expect(
      within(projection).getByText(/Missing exchange rates for USD payments/),
    ).toBeVisible()
    expect(within(ranking).getByText("USD rate unavailable")).toBeVisible()
    expect(within(ranking).getByText("$5.00")).toBeVisible()
    expect(
      within(ranking).queryByText("2", { selector: "td" }),
    ).not.toBeInTheDocument()
    await act(async () => {
      await store.getState().setExchangeRate("USD", "15000")
    })
    fireEvent.click(within(ranking).getByText("View ranking details"))
    const table = within(ranking).getByRole("table", {
      name: "Active subscriptions ranked by monthly cost",
    })
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent(
      "Cloud Service",
    )
    expect(
      within(ranking).queryByText("USD rate unavailable"),
    ).not.toBeInTheDocument()
    expect(
      within(projection).queryByText(/Missing exchange rates for USD payments/),
    ).not.toBeInTheDocument()
    expect(screen.getAllByRole("region")[0]).toBe(projection)
    fireEvent.click(within(projection).getByRole("radio", { name: "3 months" }))
    fireEvent.click(within(projection).getByText("View data table"))
    expect(
      within(projection).getByRole("table", {
        name: "Scheduled monthly spending",
      }),
    ).toBeVisible()
    expect(
      within(projection).getByText("Feb 2028", { selector: "th" }),
    ).toBeVisible()
    expect(
      within(projection).queryByText("May 2028", { selector: "th" }),
    ).not.toBeInTheDocument()
  })
})

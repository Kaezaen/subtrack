import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createMemoryRouter, RouterProvider } from "react-router"
import { DomainStorageNotice } from "@/app/domain-storage-notice"
import { createDefaultSnapshot } from "@/domain/defaults"
import { SubscriptionsPage } from "@/features/subscriptions/subscriptions-page"
import { createDomainStore } from "@/state/domain-store"
import { domainStorageKey } from "@/storage/domain-persistence"
import {
  firstId,
  firstTimestamp,
  secondId,
  subscription,
} from "./domain/fixtures"

const today = "2024-02-01"

function renderSubscriptions(
  store = createDomainStore({
    getStorage: () => localStorage,
    now: () => new Date(firstTimestamp),
    createId: () => firstId,
  }),
) {
  const router = createMemoryRouter([
    {
      path: "/",
      element: (
        <>
          <DomainStorageNotice store={store} />
          <SubscriptionsPage store={store} today={today} />
        </>
      ),
    },
    { path: "/elsewhere", element: <h1>Other page</h1> },
  ])
  return { ...render(<RouterProvider router={router} />), router, store }
}

function setField(dialog: HTMLElement, label: string, value: string) {
  fireEvent.change(within(dialog).getByLabelText(label, { exact: true }), {
    target: { value },
  })
}

async function menu(name: string, action: string) {
  const trigger = screen.getByRole("button", { name: "Actions for " + name })
  trigger.focus()
  fireEvent.keyDown(trigger, { key: "ArrowDown" })
  const popup = await screen.findByRole("menu")
  const item = within(popup).getByRole("menuitem", { name: action })
  item.focus()
  fireEvent.keyDown(item, { key: "Enter" })
  await waitFor(() =>
    expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
  )
}

function seed(...records: ReturnType<typeof subscription>[]) {
  localStorage.setItem(
    domainStorageKey,
    JSON.stringify({ ...createDefaultSnapshot(), subscriptions: records }),
  )
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe("subscription management", () => {
  it("keeps the form within a shortened visual viewport until the keyboard closes", async () => {
    const viewport = Object.assign(new EventTarget(), {
      height: window.innerHeight,
      offsetTop: 0,
      scale: 1,
    })
    vi.stubGlobal("visualViewport", viewport)
    const removeListener = vi.spyOn(viewport, "removeEventListener")
    renderSubscriptions()
    fireEvent.click(screen.getByRole("button", { name: "Add subscription" }))
    const dialog = await screen.findByRole("dialog", {
      name: "Add subscription",
    })

    viewport.height -= 240
    viewport.offsetTop = 20
    viewport.dispatchEvent(new Event("resize"))
    expect(dialog.style.getPropertyValue("--subscription-visible-height")).toBe(
      viewport.height + "px",
    )
    expect(dialog.style.getPropertyValue("--subscription-bottom-inset")).toBe(
      "220px",
    )

    viewport.height = window.innerHeight
    viewport.offsetTop = 0
    viewport.dispatchEvent(new Event("scroll"))
    expect(dialog.style.getPropertyValue("--subscription-bottom-inset")).toBe(
      "0px",
    )
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(removeListener).toHaveBeenCalledWith("resize", expect.any(Function))
    expect(removeListener).toHaveBeenCalledWith("scroll", expect.any(Function))
  })

  it("updates the next billing date when the local day changes while the page is open", () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    try {
      vi.setSystemTime(new Date(2028, 1, 29, 23, 59))
      seed(subscription({ firstBillingDate: "2028-02-29" }))
      const store = createDomainStore({ getStorage: () => localStorage })
      const router = createMemoryRouter([
        { path: "/", element: <SubscriptionsPage store={store} /> },
      ])
      render(<RouterProvider router={router} />)

      expect(screen.getByText("Feb 29, 2028")).toBeVisible()
      vi.setSystemTime(new Date(2028, 2, 1, 0, 1))
      fireEvent.focus(window)
      expect(screen.getByText("Mar 29, 2028")).toBeVisible()
    } finally {
      vi.useRealTimers()
    }
  })

  it("validates, previews month-end, accepts one submission, and hydrates on reopening", async () => {
    const { store, unmount } = renderSubscriptions()
    fireEvent.click(screen.getByRole("button", { name: "Add subscription" }))
    const dialog = await screen.findByRole("dialog", {
      name: "Add subscription",
    })
    const price = within(dialog).getByLabelText("Price", { exact: true })
    expect(price).toHaveAccessibleDescription(/Up to 2 decimal places/)
    setField(dialog, "Currency", "JPY")
    expect(price).toHaveAccessibleDescription(/Use whole units/)
    expect(price).toHaveAttribute("inputmode", "numeric")
    setField(dialog, "Currency", "IDR")
    setField(dialog, "Price", "19.999")
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Add subscription" }),
    )
    expect(price).toHaveAttribute("aria-invalid", "true")
    expect(price).toHaveAccessibleDescription(/at most 2 decimal places/i)
    expect(price).toHaveValue("19.999")
    expect(store.getState().data.subscriptions).toHaveLength(0)

    setField(dialog, "Service name", "Design Suite")
    setField(dialog, "Currency", "USD")
    setField(dialog, "Price", "19.99")
    setField(dialog, "First billing date", "2024-01-31")
    expect(within(dialog).getByText("Feb 29, 2024")).toBeVisible()
    const form = within(dialog)
      .getByRole("button", { name: "Add subscription" })
      .closest("form")
    if (!form) throw new Error("Missing subscription form")
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(
      await screen.findByRole("button", {
        name: "View details for Design Suite",
      }),
    ).toBeVisible()
    expect(store.getState().data.subscriptions).toHaveLength(1)
    expect(store.getState().data.subscriptions[0]).toMatchObject({
      id: firstId,
      amountMinor: 1999,
      firstBillingDate: "2024-01-31",
    })
    unmount()
    renderSubscriptions()
    expect(
      screen.getByRole("button", { name: "View details for Design Suite" }),
    ).toBeVisible()
  })

  it("edits an existing record and preserves identity and an unchanged billing anchor", async () => {
    seed(subscription({ name: "Design Suite" }))
    const { store } = renderSubscriptions()
    await menu("Design Suite", "Edit subscription")
    const dialog = await screen.findByRole("dialog", {
      name: "Edit subscription",
    })
    expect(within(dialog).getByLabelText("Price", { exact: true })).toHaveValue(
      "20.99",
    )
    setField(dialog, "Service name", "Design Suite Pro")
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    )
    expect(
      await screen.findByRole("button", {
        name: "View details for Design Suite Pro",
      }),
    ).toBeVisible()
    expect(store.getState().data.subscriptions[0]).toMatchObject({
      id: firstId,
      createdAt: firstTimestamp,
      firstBillingDate: "2024-01-31",
    })
    expect(
      JSON.parse(localStorage.getItem(domainStorageKey) ?? "").subscriptions[0]
        .name,
    ).toBe("Design Suite Pro")
  })

  it("pauses, cancels with confirmation, and reactivates with the original anchor", async () => {
    seed(subscription({ name: "Design Suite" }))
    renderSubscriptions()
    await menu("Design Suite", "Pause subscription")
    await waitFor(() =>
      expect(screen.getByText("Subscription paused.")).toBeVisible(),
    )
    expect(screen.getByText("No upcoming date")).toBeVisible()
    await menu("Design Suite", "Reactivate subscription")
    await waitFor(() =>
      expect(screen.getByText("Subscription reactivated.")).toBeVisible(),
    )
    expect(screen.getByText("Feb 29, 2024")).toBeVisible()
    await menu("Design Suite", "Cancel subscription")
    const confirmation = await screen.findByRole("alertdialog", {
      name: "Cancel subscription?",
    })
    fireEvent.click(
      within(confirmation).getByRole("button", { name: "Cancel subscription" }),
    )
    await waitFor(() =>
      expect(screen.getByText("Subscription cancelled.")).toBeVisible(),
    )
    await menu("Design Suite", "Reactivate subscription")
    await waitFor(() => expect(screen.getByText("Feb 29, 2024")).toBeVisible())
  })

  it("combines filters, resets them, identifies missing rates, and removes only the confirmed record", async () => {
    seed(
      subscription({ name: "Design Suite" }),
      subscription({
        id: secondId,
        name: "Music Player",
        categoryId: "music",
        currency: "IDR",
      }),
    )
    const { unmount } = renderSubscriptions()
    const filters = screen.getByRole("button", { name: "Filters" })
    expect(filters).toHaveAttribute("aria-expanded", "false")
    fireEvent.change(screen.getByLabelText("Search subscriptions"), {
      target: { value: "design" },
    })
    fireEvent.click(filters)
    expect(filters).toHaveAttribute("aria-expanded", "true")
    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "music" },
    })
    expect(filters).toHaveAccessibleName("Filters (1)")
    expect(
      screen.getByRole("heading", { name: "No matching subscriptions" }),
    ).toBeVisible()
    fireEvent.click(filters)
    expect(filters).toHaveAttribute("aria-expanded", "false")
    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }))
    expect(screen.getByLabelText("Search subscriptions")).toHaveFocus()
    expect(screen.getByLabelText("Search subscriptions")).toHaveValue("")
    expect(filters).toHaveAccessibleName("Filters")
    fireEvent.click(filters)
    expect(screen.getByLabelText("Category")).toHaveValue("")
    fireEvent.change(screen.getByLabelText("Sort by"), {
      target: { value: "cost-high" },
    })
    expect(filters).toHaveAccessibleName("Filters (1)")
    expect(screen.getByText(/No USD to IDR rate/)).toBeVisible()
    await menu("Design Suite", "Delete subscription")
    let dialog = await screen.findByRole("alertdialog", {
      name: "Delete subscription?",
    })
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Keep subscription" }),
    )
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    )
    await menu("Design Suite", "Delete subscription")
    dialog = await screen.findByRole("alertdialog", {
      name: "Delete subscription?",
    })
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Delete subscription" }),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "View details for Design Suite" }),
      ).not.toBeInTheDocument(),
    )
    unmount()
    renderSubscriptions()
    expect(
      screen.queryByRole("button", { name: "View details for Design Suite" }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "View details for Music Player" }),
    ).toBeVisible()
  })

  it("keeps a protected stored value and reports a session-only accepted change", async () => {
    localStorage.setItem(domainStorageKey, "{invalid")
    renderSubscriptions()
    fireEvent.click(screen.getByRole("button", { name: "Add subscription" }))
    const dialog = await screen.findByRole("dialog", {
      name: "Add subscription",
    })
    setField(dialog, "Service name", "Design Suite")
    setField(dialog, "Price", "25000")
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Add subscription" }),
    )
    expect(
      await screen.findByText("Subscription added for this session only."),
    ).toBeVisible()
    expect(
      screen.getByText(/Changes in this session have not been saved/),
    ).toBeVisible()
    expect(localStorage.getItem(domainStorageKey)).toBe("{invalid")
  })

  it("keeps a rejected draft visible without reporting success", async () => {
    const store = createDomainStore({
      getStorage: () => localStorage,
      now: () => new Date(Number.NaN),
      createId: () => firstId,
    })
    renderSubscriptions(store)
    fireEvent.click(screen.getByRole("button", { name: "Add subscription" }))
    const dialog = await screen.findByRole("dialog", {
      name: "Add subscription",
    })
    setField(dialog, "Service name", "Design Suite")
    setField(dialog, "Price", "25000")
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Add subscription" }),
    )
    expect(await within(dialog).findByRole("alert")).toBeVisible()
    expect(within(dialog).getByLabelText("Service name")).toHaveValue(
      "Design Suite",
    )
    expect(within(dialog).getByLabelText("Price")).toHaveValue("25000")
    expect(store.getState().data.subscriptions).toHaveLength(0)
    expect(screen.queryByText(/Subscription added/)).not.toBeInTheDocument()
  })

  it("guards dirty navigation until the draft is explicitly discarded", async () => {
    const { router } = renderSubscriptions()
    fireEvent.click(screen.getByRole("button", { name: "Add subscription" }))
    const form = await screen.findByRole("dialog", { name: "Add subscription" })
    setField(form, "Service name", "Draft name")
    await act(() => router.navigate("/elsewhere"))
    const discard = await screen.findByRole("alertdialog", {
      name: "Discard changes?",
    })
    expect(
      within(discard).getByRole("button", { name: "Keep editing" }),
    ).toHaveFocus()
    fireEvent.click(
      within(discard).getByRole("button", { name: "Keep editing" }),
    )
    expect(within(form).getByLabelText("Service name")).toHaveValue(
      "Draft name",
    )
    await act(() => router.navigate("/elsewhere"))
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Discard changes",
      }),
    )
    expect(
      await screen.findByRole("heading", { name: "Other page" }),
    ).toBeVisible()
  })

  it("says when a valid record exists only in memory after a quota error", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new DOMException("Test quota failure", "QuotaExceededError")
    })
    const { store } = renderSubscriptions()
    fireEvent.click(screen.getByRole("button", { name: "Add subscription" }))
    const dialog = await screen.findByRole("dialog", {
      name: "Add subscription",
    })
    setField(dialog, "Service name", "Design Suite")
    setField(dialog, "Price", "25000")
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Add subscription" }),
    )
    expect(
      await screen.findByText("Subscription added for this session only."),
    ).toBeVisible()
    expect(screen.getByText(/Local storage is full/)).toBeVisible()
    expect(store.getState().data.subscriptions[0].name).toBe("Design Suite")
    expect(localStorage.getItem(domainStorageKey)).toBeNull()
  })
})

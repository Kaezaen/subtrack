import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { afterEach, describe, expect, it, vi } from "vitest"
import { routes } from "@/app/router"

function renderRoute(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={router} />)
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  document.documentElement.classList.remove("dark")
})

describe("Subtrack application shell", () => {
  it("renders the overview and primary navigation", () => {
    renderRoute("/")

    expect(screen.getByRole("heading", { name: "Overview" })).toBeVisible()
    expect(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).toBeVisible()
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
      "aria-current",
      "page",
    )
  })

  it("navigates to Subscriptions and marks that link as current", async () => {
    renderRoute("/")

    const link = screen.getByRole("link", { name: "Subscriptions" })
    expect(link).toHaveAttribute("href", "/subscriptions")
    fireEvent.click(link)

    expect(
      await screen.findByRole("heading", { name: "Subscriptions" }),
    ).toBeVisible()
    expect(link).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute(
      "aria-current",
    )
  })

  it("renders Settings preferences and data controls on direct entry", () => {
    renderRoute("/settings")

    expect(screen.getByRole("heading", { name: "Settings" })).toBeVisible()
    expect(screen.getByRole("heading", { name: "Appearance" })).toBeVisible()
    expect(
      screen.getByRole("heading", { name: "Manual exchange rates" }),
    ).toBeVisible()
    expect(
      screen.getByRole("heading", { name: "Data management" }),
    ).toBeVisible()
  })

  it("shows a way back to the dashboard from an unknown route", async () => {
    renderRoute("/unknown")

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole("link", { name: "Back to Overview" }))

    expect(
      await screen.findByRole("heading", { name: "Overview" }),
    ).toBeVisible()
  })

  it.each([
    ["/", "Overview"],
    ["/subscriptions", "Subscriptions"],
    ["/calendar", "Calendar"],
    ["/analytics", "Analytics"],
    ["/settings", "Settings"],
  ])("opens %s directly and marks the matching link", (path, title) => {
    renderRoute(path)

    expect(screen.getByRole("heading", { name: title, level: 1 })).toBeVisible()
    const navigation = screen.getByRole("navigation", {
      name: "Main navigation",
    })
    expect(
      within(navigation).getByRole("link", { name: title }),
    ).toHaveAttribute("aria-current", "page")
    expect(navigation.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
  })

  it("keeps trailing-slash routes active and leaves unknown child paths unselected", () => {
    const first = renderRoute("/subscriptions/")
    expect(screen.getByRole("link", { name: "Subscriptions" })).toHaveAttribute(
      "aria-current",
      "page",
    )

    first.unmount()
    renderRoute("/subscriptions/missing")
    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible()
    expect(
      screen.getByRole("link", { name: "Subscriptions" }),
    ).not.toHaveAttribute("aria-current")
  })

  it("persists sidebar collapse and keeps icon links named", () => {
    const first = renderRoute("/")
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }))

    expect(
      screen.getByRole("button", { name: "Expand sidebar" }),
    ).toHaveAttribute("aria-expanded", "false")
    expect(screen.getByRole("link", { name: "Subscriptions" })).toBeVisible()
    expect(localStorage.getItem("subtrack:sidebar-collapsed")).toBe("true")

    first.unmount()
    renderRoute("/")
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }))
    expect(
      screen.getByRole("button", { name: "Collapse sidebar" }),
    ).toHaveAttribute("aria-expanded", "true")
  })

  it("opens the mobile dialog, navigates, and closes it", async () => {
    renderRoute("/")
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }))

    const dialog = await screen.findByRole("dialog", { name: "Navigation" })
    expect(within(dialog).getAllByRole("link")).toHaveLength(5)
    fireEvent.click(within(dialog).getByRole("link", { name: "Calendar" }))

    expect(
      await screen.findByRole("heading", { name: "Calendar" }),
    ).toBeVisible()
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    )
  })
})

describe("Theme preferences", () => {
  it("switches through the header and keeps Settings in sync after reopening", async () => {
    const first = renderRoute("/settings")
    const trigger = screen.getByRole("button", { name: /Theme, System/ })
    fireEvent.keyDown(trigger, { key: "ArrowDown" })
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Dark" }))

    expect(document.documentElement).toHaveClass("dark")
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked()
    expect(localStorage.getItem("subtrack:theme")).toBe("dark")

    first.unmount()
    renderRoute("/settings")
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked()
    fireEvent.click(screen.getByRole("radio", { name: "Light" }))
    expect(document.documentElement).not.toHaveClass("dark")
    expect(screen.getByRole("button", { name: /Theme, Light/ })).toBeVisible()
  })

  it("follows system changes only in System mode", () => {
    const media = Object.assign(new EventTarget(), { matches: true })
    vi.stubGlobal("matchMedia", () => media)
    renderRoute("/settings")

    expect(screen.getByRole("radio", { name: "System" })).toBeChecked()
    expect(document.documentElement).toHaveClass("dark")
    act(() => {
      media.matches = false
      media.dispatchEvent(new Event("change"))
    })
    expect(document.documentElement).not.toHaveClass("dark")

    fireEvent.click(screen.getByRole("radio", { name: "Light" }))
    act(() => {
      media.matches = true
      media.dispatchEvent(new Event("change"))
    })
    expect(document.documentElement).not.toHaveClass("dark")
  })

  it("still switches the current theme when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Storage blocked")
    })
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage blocked")
    })
    renderRoute("/settings")

    expect(screen.getByRole("radio", { name: "System" })).toBeChecked()
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }))
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked()
    expect(document.documentElement).toHaveClass("dark")
  })
})

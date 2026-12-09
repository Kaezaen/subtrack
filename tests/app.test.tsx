import { fireEvent, render, screen } from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { describe, expect, it } from "vitest"
import { routes } from "@/app/router"

function renderRoute(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
}

describe("Subtrack scaffold", () => {
  it("renders the dashboard and primary navigation", () => {
    renderRoute("/")

    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeVisible()
    expect(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).toBeVisible()
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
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
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute(
      "aria-current",
    )
  })

  it("renders the Settings placeholder on direct entry", () => {
    renderRoute("/settings")

    expect(screen.getByRole("heading", { name: "Settings" })).toBeVisible()
    expect(
      screen.getByText(
        "Preferences and data controls are planned for a later phase.",
      ),
    ).toBeVisible()
  })

  it("shows a way back to the dashboard from an unknown route", async () => {
    renderRoute("/unknown")

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole("link", { name: "Back to dashboard" }))

    expect(
      await screen.findByRole("heading", { name: "Dashboard" }),
    ).toBeVisible()
  })
})

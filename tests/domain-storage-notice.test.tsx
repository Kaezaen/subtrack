import { act, fireEvent, render, screen } from "@testing-library/react"
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router"
import { describe, expect, it } from "vitest"
import { DomainStorageNotice } from "@/app/domain-storage-notice"
import { ThemeProvider } from "@/app/theme"
import { SettingsPage } from "@/features/settings/settings-page"
import { createDomainStore } from "@/state/domain-store"
import { sampleInput } from "./domain/fixtures"

describe("domain storage notice", () => {
  it("keeps successful startup quiet", () => {
    const store = createDomainStore({
      getStorage: () => ({ getItem: () => null, setItem: () => undefined }),
    })
    render(
      <MemoryRouter>
        <DomainStorageNotice store={store} />
      </MemoryRouter>,
    )
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("reports preserved invalid data and adds unsaved status after a session change", async () => {
    const store = createDomainStore({
      getStorage: () => ({
        getItem: () => "{invalid",
        setItem: () => undefined,
      }),
    })
    render(
      <MemoryRouter>
        <DomainStorageNotice store={store} />
      </MemoryRouter>,
    )
    expect(screen.getByRole("status")).toHaveTextContent(
      /original data is preserved/i,
    )
    expect(screen.getByRole("status")).not.toHaveTextContent(
      /changes in this session have not been saved/i,
    )
    await act(async () => {
      await store.getState().addSubscription(sampleInput)
    })
    expect(screen.getByRole("status")).toHaveTextContent(
      /changes in this session have not been saved/i,
    )
  })

  it("opens backup and recovery from another route while keeping session data", async () => {
    const store = createDomainStore({
      getStorage: () => ({
        getItem: () => "{invalid",
        setItem: () => undefined,
      }),
    })
    await store.getState().addSubscription(sampleInput)

    const router = createMemoryRouter([
      { path: "/", element: <DomainStorageNotice store={store} /> },
      {
        path: "/settings",
        element: (
          <ThemeProvider>
            <SettingsPage store={store} />
          </ThemeProvider>
        ),
      },
    ])
    render(<RouterProvider router={router} />)

    const recovery = screen.getByRole("link", {
      name: "Open backup and recovery",
    })
    expect(recovery).toHaveAttribute("href", "/settings#data-management")
    fireEvent.click(recovery)

    const heading = await screen.findByRole("heading", {
      name: "Data management",
    })
    expect(heading).toHaveFocus()
    expect(screen.getByRole("button", { name: "Export backup" })).toBeVisible()
    expect(store.getState().persistence.hasUnsavedChanges).toBe(true)
    expect(store.getState().data.subscriptions).toHaveLength(1)
  })
})

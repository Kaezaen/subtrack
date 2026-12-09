import { lazy, Suspense, useEffect, useState } from "react"
import { Outlet, useMatches } from "react-router"
import * as z from "zod/mini"
import { AppHeader } from "@/app/app-header"
import { AppSidebar } from "@/app/app-sidebar"
import { ThemeProvider } from "@/app/theme"
import { TooltipProvider } from "@/components/ui/tooltip"
import {
  readAppearancePreference,
  saveAppearancePreference,
} from "@/lib/appearance-storage"

const sidebarKey = "subtrack:sidebar-collapsed"
const sidebarPreferenceSchema = z.enum(["true", "false"])
const DomainStorageNotice = lazy(async () => ({
  default: (await import("@/app/domain-storage-notice")).DomainStorageNotice,
}))

export function AppShell() {
  const [collapsed, setCollapsed] = useState(
    () =>
      sidebarPreferenceSchema.safeParse(readAppearancePreference(sidebarKey))
        .data === "true",
  )
  const currentPage = useMatches().at(-1)?.handle
  const title = typeof currentPage === "string" ? currentPage : "Subtrack"

  useEffect(() => {
    document.title = title === "Subtrack" ? title : title + " | Subtrack"
  }, [title])

  function toggleSidebar() {
    const next = !collapsed
    setCollapsed(next)
    saveAppearancePreference(sidebarKey, String(next))
  }

  return (
    <ThemeProvider>
      <TooltipProvider delayDuration={200}>
        <a
          href="#main-content"
          className="sr-only z-60 rounded-md border border-input bg-card px-4 py-2 text-sm font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <div className="app-shell" data-sidebar-collapsed={collapsed}>
          <AppSidebar collapsed={collapsed} onToggle={toggleSidebar} />
          <div className="min-w-0">
            <AppHeader title={title} />
            <main
              id="main-content"
              tabIndex={-1}
              className="page-inset page-content"
            >
              <Suspense fallback={null}>
                <DomainStorageNotice />
              </Suspense>
              <Outlet />
            </main>
          </div>
        </div>
      </TooltipProvider>
    </ThemeProvider>
  )
}

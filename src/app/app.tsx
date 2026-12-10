import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { Outlet, useLocation, useMatches } from "react-router"
import * as z from "zod/mini"
import { AppHeader } from "@/app/app-header"
import { AppSidebar } from "@/app/app-sidebar"
import { MobileNavigation } from "@/app/mobile-navigation"
import { ThemeProvider } from "@/app/theme"
import { TooltipProvider } from "@/components/ui/tooltip"
import {
  readAppearancePreference,
  saveAppearancePreference,
} from "@/lib/appearance-storage"

const sidebarKey = "subtrack:sidebar-collapsed"
const sidebarPreferenceSchema = z.enum(["true", "false"])
const mobileQuery = "(width < 700px)"
const compactQuery = "(700px <= width <= 960px)"

function subscribeToLayout(change: () => void) {
  const mobile = window.matchMedia?.(mobileQuery)
  const compact = window.matchMedia?.(compactQuery)
  mobile?.addEventListener("change", change)
  compact?.addEventListener("change", change)
  return () => {
    mobile?.removeEventListener("change", change)
    compact?.removeEventListener("change", change)
  }
}

function readLayout() {
  if (window.matchMedia?.(mobileQuery).matches) return "mobile"
  return window.matchMedia?.(compactQuery).matches ? "compact" : "desktop"
}

const DomainStorageNotice = lazy(async () => ({
  default: (await import("@/app/domain-storage-notice")).DomainStorageNotice,
}))

export function AppShell() {
  const previousNavigationHref = useRef<string | null | undefined>(undefined)
  const subscribe = useCallback(
    (change: () => void) =>
      subscribeToLayout(() => {
        const focused = document.activeElement
        if (focused?.closest(".app-sidebar, .mobile-navigation")) {
          previousNavigationHref.current =
            focused instanceof HTMLAnchorElement ? focused.href : null
        }
        change()
      }),
    [],
  )
  const layout = useSyncExternalStore(subscribe, readLayout)
  const [collapsed, setCollapsed] = useState(
    () =>
      sidebarPreferenceSchema.safeParse(readAppearancePreference(sidebarKey))
        .data === "true",
  )
  const currentPage = useMatches().at(-1)?.handle
  const title = typeof currentPage === "string" ? currentPage : "Subtrack"
  const { pathname, hash } = useLocation()
  const previousPath = useRef(pathname)
  const shellRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const previousHref = previousNavigationHref.current
    previousNavigationHref.current = undefined
    if (
      previousHref !== undefined &&
      document.activeElement === document.body
    ) {
      const links = Array.from(
        shellRef.current?.querySelectorAll<HTMLAnchorElement>(
          ".app-sidebar nav a, .mobile-navigation a",
        ) ?? [],
      )
      const focusTarget =
        links.find((link) => link.href === previousHref) ??
        links.find((link) => link.getAttribute("aria-current") === "page") ??
        mainRef.current
      focusTarget?.focus({ preventScroll: true })
    }
  }, [layout])

  useEffect(() => {
    if (pathname === previousPath.current) return
    previousPath.current = pathname
    if (!hash) {
      document.documentElement.scrollTop = 0
      mainRef.current?.focus({ preventScroll: true })
    }
  }, [pathname, hash])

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
        <div
          ref={shellRef}
          className="app-shell"
          data-layout={layout}
          data-sidebar-collapsed={collapsed}
        >
          {layout !== "mobile" ? (
            <AppSidebar
              collapsed={collapsed || layout === "compact"}
              onToggle={layout === "desktop" ? toggleSidebar : undefined}
            />
          ) : null}
          <div className="min-w-0">
            <AppHeader mobile={layout === "mobile"} />
            <main
              id="main-content"
              ref={mainRef}
              tabIndex={-1}
              className="page-inset page-content"
            >
              <Suspense fallback={null}>
                <DomainStorageNotice />
              </Suspense>
              <Outlet />
            </main>
          </div>
          {layout === "mobile" ? <MobileNavigation /> : null}
        </div>
      </TooltipProvider>
    </ThemeProvider>
  )
}

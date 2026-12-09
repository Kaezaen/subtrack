import { type ReactNode, useEffect } from "react"
import { Link, useLocation } from "react-router"
import { Button } from "@/components/ui/button"

export const settingsSections = {
  appearance: { id: "appearance", label: "Appearance" },
  currency: { id: "currency-preferences", label: "Currency" },
  exchangeRates: { id: "exchange-rates", label: "Exchange rates" },
  dataManagement: { id: "data-management", label: "Backups" },
  privacy: { id: "privacy", label: "Privacy" },
  reset: { id: "data-reset", label: "Reset data" },
} as const

export function SettingsSectionNavigation() {
  const { hash, key } = useLocation()

  useEffect(() => {
    const section = Object.values(settingsSections).find(
      ({ id }) => hash === `#${id}`,
    )
    if (!section) return

    const heading = document.getElementById(section.id)
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView?.({ block: "start" })
  }, [hash, key])

  return (
    <nav
      aria-label="Settings sections"
      className="min-w-0 xl:sticky xl:top-[calc(5rem+env(safe-area-inset-top))] xl:self-start"
    >
      <ul className="flex flex-wrap gap-1 xl:grid">
        {Object.values(settingsSections).map(({ id, label }) => (
          <li key={id}>
            <Button
              asChild
              variant="ghost"
              className="min-h-11 justify-start px-1 aria-[current=location]:border-primary aria-[current=location]:bg-accent aria-[current=location]:text-accent-foreground sm:px-2.5 xl:w-full"
            >
              <Link
                to={`#${id}`}
                aria-current={hash === `#${id}` ? "location" : undefined}
              >
                {label}
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function SettingsSectionHeading({
  id,
  children,
}: {
  id: string
  children: ReactNode
}) {
  return (
    <h2
      id={id}
      tabIndex={-1}
      className="scroll-mt-(--panel-spacing) rounded-sm text-section-title font-semibold tracking-[-0.025em] focus:outline-2 focus:outline-offset-3 focus:outline-ring"
    >
      {children}
    </h2>
  )
}

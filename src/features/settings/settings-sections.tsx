import { cn } from "cn"
import { ChevronRight, type LucideIcon } from "lucide-react"
import { type ReactNode, useEffect, useId } from "react"
import { useLocation } from "react-router"

export const settingsSections = {
  account: { id: "account", label: "Guest workspace" },
  appearance: { id: "appearance", label: "Appearance" },
  currency: { id: "currency-preferences", label: "Currency" },
  exchangeRates: { id: "exchange-rates", label: "Exchange rates" },
  calendar: { id: "calendar-preferences", label: "Calendar preferences" },
  dataManagement: { id: "data-management", label: "Data management" },
  privacy: { id: "privacy", label: "Privacy" },
  about: { id: "about", label: "About Subtrack" },
  reset: { id: "data-reset", label: "Reset device data" },
} as const

export function useSettingsFragment() {
  const { hash, key } = useLocation()

  useEffect(() => {
    const section = Object.values(settingsSections).find(
      ({ id }) => hash === `#${id}`,
    )
    if (!section) return

    const heading = document.getElementById(section.id)
    const disclosure = heading?.closest("details")
    if (disclosure) disclosure.open = true
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView?.({ block: "start" })
  }, [hash, key])
}

export function SettingsGroup({
  title,
  id,
  className,
  children,
}: {
  title: string
  id?: string
  className?: string
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={id ?? headingId}
      className={cn("min-w-0", className)}
    >
      <h2
        id={id ?? headingId}
        tabIndex={id ? -1 : undefined}
        className="mb-1.5 ml-3.5 w-fit rounded-sm text-component-title font-semibold focus:outline-3 focus:outline-offset-3 focus:outline-ring"
      >
        {title}
      </h2>
      <div className="divide-y rounded-[1.0625rem] bg-card text-card-foreground">
        {children}
      </div>
    </section>
  )
}

export const settingsRowClass =
  "grid min-h-15 w-full min-w-0 cursor-pointer grid-cols-[1.8125rem_minmax(0,1fr)_1rem] items-center gap-3 rounded-xl px-3.5 py-2.5 text-left hover:bg-accent/55 active:bg-accent focus-visible:relative focus-visible:z-10 focus-visible:-outline-offset-3"

export function SettingsRowContent({
  icon: Icon,
  label,
  summary,
  destructive,
}: {
  icon: LucideIcon
  label: string
  summary: string
  destructive?: boolean
}) {
  return (
    <>
      <span
        className={cn(
          "grid size-[1.8125rem] place-items-center rounded-[0.5625rem]",
          destructive
            ? "bg-danger-surface text-destructive"
            : "bg-information-surface text-information",
        )}
      >
        <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span
          className={cn(
            "block text-body font-semibold",
            destructive && "text-destructive",
          )}
        >
          {label}
        </span>
        <span className="block text-caption text-muted-foreground">
          {summary}
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-4 text-muted-foreground group-open/setting:rotate-90"
      />
    </>
  )
}

export function SettingsDisclosure({
  section,
  title = section.label,
  icon,
  summary,
  children,
}: {
  section: { id: string; label: string }
  title?: string
  icon: LucideIcon
  summary: string
  children: ReactNode
}) {
  return (
    <details className="group/setting min-w-0">
      <summary
        className={cn(
          settingsRowClass,
          "list-none [&::-webkit-details-marker]:hidden",
        )}
      >
        <SettingsRowContent
          icon={icon}
          label={section.label}
          summary={summary}
        />
      </summary>
      <section
        aria-labelledby={section.id}
        className="grid min-w-0 gap-3 border-t px-3.5 py-4"
      >
        <h3
          id={section.id}
          tabIndex={-1}
          className="w-fit max-w-full rounded-sm text-component-title font-semibold [overflow-wrap:anywhere] focus:outline-3 focus:outline-offset-3 focus:outline-ring"
        >
          {title}
        </h3>
        {children}
      </section>
    </details>
  )
}

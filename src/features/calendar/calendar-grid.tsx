import { cn } from "cn"
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react"
import { type KeyboardEvent, useId, useRef } from "react"
import { Button } from "@/components/ui/button"
import type { BillingOccurrence } from "@/domain/billing"
import {
  getCalendarMonth,
  getWeekdayOffset,
  shiftCalendarDate,
} from "@/domain/calendar"
import type { WeekStart } from "@/domain/schemas"

const dayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]
const monthLabel = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
const dateLabel = new Intl.DateTimeFormat("en", {
  dateStyle: "full",
  timeZone: "UTC",
})

export function calendarDayLabel(day: string) {
  return dateLabel.format(new Date(day + "T00:00:00Z"))
}

export function CalendarGrid({
  month,
  today,
  weekStart,
  selected,
  focused,
  occurrences,
  recordNames,
  onSelect,
  onMoveFocus,
}: {
  month: ReturnType<typeof getCalendarMonth>
  today: string
  weekStart: WeekStart
  selected: string
  focused: string
  occurrences: ReadonlyMap<string, readonly BillingOccurrence[]>
  recordNames: ReadonlyMap<string, string>
  onSelect: (date: string) => void
  onMoveFocus: (date: string) => void
}) {
  const heading = useId()
  const keyboardHelp = useId()
  const grid = useRef<HTMLDivElement>(null)
  const weekdays =
    weekStart === "monday" ? [...dayNames.slice(1), dayNames[0]] : dayNames
  const title = monthLabel.format(new Date(month.start + "T00:00:00Z"))
  const moves = [
    { amount: -12, label: "Previous year", icon: ChevronsLeft },
    { amount: -1, label: "Previous month", icon: ChevronLeft },
    { amount: 1, label: "Next month", icon: ChevronRight },
    { amount: 12, label: "Next year", icon: ChevronsRight },
  ]

  function focusDay(day: string) {
    requestAnimationFrame(() =>
      grid.current
        ?.querySelector<HTMLButtonElement>('[data-day="' + day + '"]')
        ?.focus(),
    )
  }

  function keyMove(event: KeyboardEvent<HTMLButtonElement>, day: string) {
    let target: string | null
    switch (event.key) {
      case "ArrowLeft":
        target = shiftCalendarDate(day, -1, "days")
        break
      case "ArrowRight":
        target = shiftCalendarDate(day, 1, "days")
        break
      case "ArrowUp":
        target = shiftCalendarDate(day, -7, "days")
        break
      case "ArrowDown":
        target = shiftCalendarDate(day, 7, "days")
        break
      case "Home":
        target = shiftCalendarDate(
          day,
          -getWeekdayOffset(day, weekStart),
          "days",
        )
        break
      case "End":
        target = shiftCalendarDate(
          day,
          6 - getWeekdayOffset(day, weekStart),
          "days",
        )
        break
      case "PageUp":
        target = shiftCalendarDate(day, event.shiftKey ? -12 : -1, "months")
        break
      case "PageDown":
        target = shiftCalendarDate(day, event.shiftKey ? 12 : 1, "months")
        break
      default:
        return
    }
    event.preventDefault()
    if (!target) return
    onMoveFocus(target)
    focusDay(target)
  }

  return (
    <section
      aria-labelledby={heading}
      className="min-w-0 rounded-lg border bg-card text-card-foreground"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-3 py-3 sm:px-4">
        <h2
          id={heading}
          aria-live="polite"
          className="text-section-title font-semibold tracking-[-0.025em]"
        >
          {title}
        </h2>
        <div
          role="group"
          aria-label="Calendar navigation"
          className="flex max-w-full flex-wrap items-center gap-0.5"
        >
          {moves.map(({ amount, label, icon: Icon }) => {
            const target = shiftCalendarDate(focused, amount, "months")
            return (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11"
                key={label}
                aria-label={label}
                disabled={!target}
                onClick={() => {
                  if (target) onSelect(target)
                }}
              >
                <Icon aria-hidden="true" />
              </Button>
            )
          })}
          <Button
            type="button"
            variant="outline"
            className="ml-1 min-h-11"
            onClick={() => onSelect(today)}
          >
            Today
          </Button>
        </div>
      </header>
      <p id={keyboardHelp} className="sr-only">
        Use the arrow keys to move between dates, Enter to select, or Page Up
        and Page Down to change months.
      </p>
      <div
        ref={grid}
        role="grid"
        aria-labelledby={heading}
        aria-describedby={keyboardHelp}
      >
        <div role="row" className="grid grid-cols-7 border-b bg-muted/35">
          {weekdays.map((name) => (
            <div
              key={name}
              role="columnheader"
              aria-label={name}
              className="min-w-0 px-1 py-2 text-center text-xs font-medium text-muted-foreground"
            >
              {name.slice(0, 3)}
            </div>
          ))}
        </div>
        {month.weeks.map((week, index) => (
          <div
            role="row"
            key={index}
            className="grid grid-cols-7 divide-x not-first-of-type:border-t"
          >
            {week.map((day, column) => {
              if (!day)
                return (
                  <div
                    key={column}
                    role="gridcell"
                    aria-disabled="true"
                    className="min-h-14 bg-muted/25"
                  />
                )
              const outside = day < month.start || day > month.end
              const active = day === selected
              const events = occurrences.get(day) ?? []
              const count = events.length
              const eventText =
                count === 1
                  ? "1 scheduled payment"
                  : count + " scheduled payments"
              return (
                <div
                  key={day}
                  role="gridcell"
                  aria-selected={active}
                  className="min-w-0"
                >
                  <button
                    type="button"
                    data-day={day}
                    tabIndex={day === focused ? 0 : -1}
                    aria-current={day === today ? "date" : undefined}
                    aria-label={
                      calendarDayLabel(day) +
                      (outside ? ", adjacent month" : ", " + eventText) +
                      (active ? ", selected" : "")
                    }
                    className={cn(
                      "flex h-full min-h-14 w-full min-w-0 flex-col items-center gap-0.5 px-0.5 py-1.5 text-left text-sm hover:bg-accent/60 focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-accent sm:min-h-23 sm:items-stretch sm:p-1.5",
                      outside && "bg-muted/25 text-muted-foreground",
                      active &&
                        "bg-accent text-accent-foreground shadow-[inset_0_0_0_2px_var(--primary)] forced-colors:outline-2 forced-colors:-outline-offset-2",
                    )}
                    onClick={() => {
                      onSelect(day)
                      if (outside) focusDay(day)
                    }}
                    onKeyDown={(event) => keyMove(event, day)}
                  >
                    <span
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full font-medium tabular-nums",
                        day === today &&
                          "bg-primary text-primary-foreground forced-colors:outline-1",
                      )}
                    >
                      {Number(day.slice(-2))}
                    </span>
                    {count > 0 && (
                      <>
                        <span
                          aria-hidden="true"
                          className="inline-flex items-center gap-0.5 text-xs sm:hidden"
                        >
                          <span className="size-1.5 rounded-full bg-current" />
                          {count}
                        </span>
                        <span
                          aria-hidden="true"
                          className="hidden min-w-0 gap-0.5 sm:grid"
                        >
                          {events.slice(0, 2).map((event) => (
                            <span
                              key={event.subscriptionId}
                              className="truncate rounded-sm bg-muted px-1 text-[0.6875rem] font-medium text-foreground"
                            >
                              {recordNames.get(event.subscriptionId)}
                            </span>
                          ))}
                          {count > 2 && (
                            <span className="truncate px-1 text-[0.6875rem]">
                              +{count - 2} more
                            </span>
                          )}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {occurrences.size > 0 && (
        <p className="flex items-center gap-1.5 border-t px-3 py-2 text-xs text-muted-foreground sm:hidden">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-current"
          />
          Counts show scheduled payments.
        </p>
      )}
    </section>
  )
}

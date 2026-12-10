import { cn } from "cn"
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Ellipsis,
} from "lucide-react"
import { type KeyboardEvent, useId, useRef } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
const shortDateLabel = new Intl.DateTimeFormat("en", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
})
const yearMoves = [
  { amount: -12, label: "Previous year", icon: ChevronsLeft },
  { amount: 12, label: "Next year", icon: ChevronsRight },
]
const monthButton = "size-11 shrink-0 text-muted-foreground"

export function calendarDayLabel(day: string, includeYear = true) {
  return (includeYear ? dateLabel : shortDateLabel).format(
    new Date(day + "T00:00:00Z"),
  )
}

export function CalendarGrid({
  month,
  today,
  weekStart,
  selected,
  focused,
  occurrences,
  onSelect,
  onMoveFocus,
}: {
  month: ReturnType<typeof getCalendarMonth>
  today: string
  weekStart: WeekStart
  selected: string
  focused: string
  occurrences: ReadonlyMap<string, readonly BillingOccurrence[]>
  onSelect: (date: string) => void
  onMoveFocus: (date: string) => void
}) {
  const heading = useId()
  const keyboardHelp = useId()
  const grid = useRef<HTMLDivElement>(null)
  const weekdays =
    weekStart === "monday" ? [...dayNames.slice(1), dayNames[0]] : dayNames
  const title = monthLabel.format(new Date(month.start + "T00:00:00Z"))
  const previousMonth = shiftCalendarDate(focused, -1, "months")
  const nextMonth = shiftCalendarDate(focused, 1, "months")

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
      className="min-w-0 rounded-[1.0625rem] bg-card p-2.5 text-card-foreground @min-[40rem]/page:rounded-(--surface-radius) @min-[40rem]/page:px-4.5 @min-[40rem]/page:py-4"
    >
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-x-1 gap-y-0.5 pb-2">
        <h2
          id={heading}
          aria-live="polite"
          className="text-section-title font-semibold tracking-[-0.025em] [overflow-wrap:anywhere]"
        >
          {title}
        </h2>
        <div
          role="group"
          aria-label="Calendar navigation"
          className="flex max-w-full flex-wrap items-center"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={monthButton}
            aria-label="Previous month"
            disabled={!previousMonth}
            onClick={() => previousMonth && onSelect(previousMonth)}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 px-1.5 text-accent-foreground"
            onClick={() => onSelect(today)}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={monthButton}
            aria-label="Next month"
            disabled={!nextMonth}
            onClick={() => nextMonth && onSelect(nextMonth)}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={monthButton}
                aria-label="Jump by year"
              >
                <Ellipsis aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {yearMoves.map(({ amount, label, icon: Icon }) => {
                const target = shiftCalendarDate(focused, amount, "months")
                return (
                  <DropdownMenuItem
                    key={label}
                    className="min-h-11"
                    disabled={!target}
                    onSelect={() => target && onSelect(target)}
                  >
                    <Icon aria-hidden="true" />
                    {label}
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <p id={keyboardHelp} className="sr-only">
        Use arrow keys to move, Enter or Space to select, Home and End to move
        within a week, or Page Up and Page Down to change months. Hold Shift
        with Page Up or Page Down to change years.
      </p>
      <div
        ref={grid}
        role="grid"
        aria-labelledby={heading}
        aria-describedby={keyboardHelp}
      >
        <div role="row" className="grid grid-cols-7 border-y">
          {weekdays.map((name) => (
            <div
              key={name}
              role="columnheader"
              aria-label={name}
              className="min-w-0 py-1.5 text-center text-caption text-muted-foreground"
            >
              {name.slice(0, 3)}
            </div>
          ))}
        </div>
        {month.weeks.map((week, index) => (
          <div
            role="row"
            key={index}
            className="grid grid-cols-7 [&+&]:border-t"
          >
            {week.map((day, column) => {
              if (!day)
                return (
                  <div
                    key={column}
                    role="gridcell"
                    aria-disabled="true"
                    className="min-h-12"
                  />
                )
              const outside = day < month.start || day > month.end
              const active = day === selected
              const count = occurrences.get(day)?.length ?? 0
              const eventText =
                count === 1
                  ? "1 scheduled payment"
                  : count + " scheduled payments"
              return (
                <div
                  key={day}
                  role="gridcell"
                  aria-selected={active}
                  className="min-w-0 p-0.5"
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
                      "flex h-full min-h-11 w-full min-w-0 flex-col items-center gap-0.5 rounded-[0.5625rem] px-0.5 pt-1 text-sm hover:bg-accent/60 focus-visible:relative focus-visible:z-10 focus-visible:-outline-offset-3 active:bg-accent @min-[22rem]/page:min-h-[2.9375rem] @min-[40rem]/page:min-h-[3.8125rem] @min-[40rem]/page:pt-1.5",
                      outside && "text-muted-foreground",
                      active &&
                        "bg-accent text-accent-foreground ring-1 ring-primary/65 ring-inset forced-colors:outline-1 forced-colors:-outline-offset-1",
                    )}
                    onClick={() => {
                      onSelect(day)
                      if (outside) focusDay(day)
                    }}
                    onKeyDown={(event) => keyMove(event, day)}
                  >
                    <span
                      className={cn(
                        "grid h-6 min-w-6 shrink-0 place-items-center rounded-[0.4375rem] px-0.5 font-medium tabular-nums",
                        day === today &&
                          "bg-primary text-primary-foreground forced-colors:outline-1",
                      )}
                    >
                      {Number(day.slice(-2))}
                    </span>
                    {count > 0 && (
                      <span
                        aria-hidden="true"
                        className="flex max-w-full items-center justify-center gap-[3px] text-[0.625rem] leading-none text-accent-foreground"
                      >
                        <span className="size-1 shrink-0 rounded-full bg-current forced-colors:bg-[ButtonText]" />
                        {count === 2 && (
                          <span className="size-1 shrink-0 rounded-full bg-current forced-colors:bg-[ButtonText]" />
                        )}
                        {count > 2 && <span>{count}</span>}
                      </span>
                    )}
                  </button>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}

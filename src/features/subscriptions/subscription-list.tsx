import { cn } from "cn"
import {
  Briefcase,
  Code,
  Film,
  Gamepad2,
  GraduationCap,
  Heart,
  MoreHorizontal,
  Music,
  Server,
  Shapes,
  Sparkles,
} from "lucide-react"
import { useId, useRef } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { CurrencyCode } from "@/domain/currencies"
import { defaultCategories } from "@/domain/defaults"
import type {
  Category,
  Subscription,
  SubscriptionStatus,
} from "@/domain/schemas"
import {
  formatBillingDate,
  formatPriceParts,
  frequencyLabels,
  lifecycleActions,
  statusLabels,
  type SubscriptionRow,
} from "./subscription-model"

const categoryIcons = {
  film: Film,
  music: Music,
  briefcase: Briefcase,
  sparkles: Sparkles,
  code: Code,
  server: Server,
  "graduation-cap": GraduationCap,
  "gamepad-2": Gamepad2,
  heart: Heart,
  shapes: Shapes,
}

const statusColors = {
  active: "text-success",
  paused: "text-warning",
  cancelled: "text-muted-foreground",
}

const categoryPalette: Partial<Record<string, string>> = {
  productivity: "var(--chart-1)",
  entertainment: "var(--chart-2)",
  music: "var(--chart-3)",
  education: "var(--chart-4)",
  infrastructure: "var(--chart-5)",
}

export function categoryDisplayColor(category?: Readonly<Category>) {
  if (!category) return undefined
  const usesDefaultColor = defaultCategories.some(
    ({ id, color }) =>
      id === category.id &&
      color.toLowerCase() === category.color.toLowerCase(),
  )
  return (
    (usesDefaultColor ? categoryPalette[category.id] : undefined) ??
    category.color
  )
}

export type SubscriptionAction =
  "detail" | "edit" | "pause" | "reactivate" | "cancel" | "delete"
export type OnSubscriptionAction = (
  action: SubscriptionAction,
  id: string,
  trigger: HTMLElement,
) => void

export const actionLabels = {
  detail: "View details",
  edit: "Edit subscription",
  pause: "Pause subscription",
  reactivate: "Reactivate subscription",
  cancel: "Cancel subscription",
  delete: "Delete subscription",
}

export function ServiceIcon({
  record,
  category,
  className,
}: {
  record: Readonly<Subscription>
  category?: Readonly<Category>
  className?: string
}) {
  const Icon = category ? categoryIcons[category.icon] : Shapes
  const color = record.color ?? categoryDisplayColor(category)
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground",
        className,
      )}
      style={
        color
          ? {
              backgroundColor: `color-mix(in srgb, ${color} 18%, var(--card))`,
              color: `color-mix(in srgb, ${color} 55%, var(--foreground))`,
            }
          : undefined
      }
      aria-hidden="true"
    >
      <Icon size={16} strokeWidth={1.7} />
    </span>
  )
}

export function StatusIndicator({ status }: { status: SubscriptionStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs [overflow-wrap:anywhere]",
        statusColors[status],
      )}
    >
      <span
        className="size-1.5 shrink-0 rounded-full bg-current"
        aria-hidden="true"
      />
      {statusLabels[status]}
    </span>
  )
}

function RowActions({
  record,
  onAction,
}: {
  record: Readonly<Subscription>
  onAction: OnSubscriptionAction
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const nextOverlay = useRef(false)
  const focusStyle =
    "min-h-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"

  function select(action: SubscriptionAction) {
    if (!trigger.current) return
    nextOverlay.current = action !== "pause" && action !== "reactivate"
    onAction(action, record.id, trigger.current)
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          size="icon"
          variant="ghost"
          className="size-11 text-muted-foreground"
          aria-label={"Actions for " + record.name}
        >
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-52"
        onCloseAutoFocus={(event) => {
          if (nextOverlay.current) event.preventDefault()
          nextOverlay.current = false
        }}
      >
        <DropdownMenuItem
          className={focusStyle}
          onSelect={() => select("detail")}
        >
          {actionLabels.detail}
        </DropdownMenuItem>
        <DropdownMenuItem
          className={focusStyle}
          onSelect={() => select("edit")}
        >
          {actionLabels.edit}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Status changes apply only in Subtrack.
        </DropdownMenuLabel>
        {lifecycleActions(record.status).map((action) => (
          <DropdownMenuItem
            key={action}
            className={focusStyle}
            onSelect={() => select(action)}
          >
            {actionLabels[action]}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className={focusStyle}
          variant="destructive"
          onSelect={() => select("delete")}
        >
          {actionLabels.delete}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const headerCell = "px-3 py-3.5 text-left text-xs font-medium"
const bodyCell =
  "min-w-0 align-middle @min-[44rem]/page:px-3 @min-[44rem]/page:py-2"

export function SubscriptionList({
  rows,
  today,
  baseCurrency,
  isCostSort,
  onAction,
}: {
  rows: readonly SubscriptionRow[]
  today: string
  baseCurrency: CurrencyCode
  isCostSort: boolean
  onAction: OnSubscriptionAction
}) {
  const listId = useId()
  return (
    <div className="rounded-[1.125rem] bg-card text-card-foreground @min-[44rem]/page:rounded-[1.375rem]">
      <table
        role="table"
        className="block w-full border-collapse @min-[44rem]/page:table @min-[44rem]/page:table-fixed"
      >
        <caption className="sr-only">Subscriptions</caption>
        <thead
          role="rowgroup"
          className="sr-only text-muted-foreground @min-[44rem]/page:not-sr-only @min-[44rem]/page:table-header-group"
        >
          <tr role="row" className="block @min-[44rem]/page:table-row">
            <th
              role="columnheader"
              scope="col"
              className={headerCell + " w-[47%] pl-4"}
            >
              Service
            </th>
            <th
              role="columnheader"
              scope="col"
              className={headerCell + " w-[18%]"}
            >
              Price
            </th>
            <th
              role="columnheader"
              scope="col"
              className={headerCell + " w-[15%]"}
            >
              Next billing
            </th>
            <th
              role="columnheader"
              scope="col"
              className={headerCell + " w-[12%]"}
            >
              Status
            </th>
            <th
              role="columnheader"
              scope="col"
              className={headerCell + " w-16"}
            >
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody
          role="rowgroup"
          className="block divide-y @min-[44rem]/page:table-row-group @min-[44rem]/page:border-t"
        >
          {rows.map(({ record, category, nextBillingDate, missingRate }) => {
            const { price, currencyLabel } = formatPriceParts(
              record.amountMinor,
              record.currency,
            )
            const categoryId = category ? listId + "-" + record.id : undefined
            const billingToday = nextBillingDate === today
            const billingDate =
              nextBillingDate && formatBillingDate(nextBillingDate)
            const shortDate = nextBillingDate?.startsWith(today.slice(0, 4))
              ? billingDate?.split(",")[0]
              : billingDate
            return (
              <tr
                key={record.id}
                role="row"
                className="relative grid min-h-[4.3125rem] grid-cols-[minmax(0,1fr)_2.75rem] content-center gap-x-1 py-2 pr-1 pl-2.5 @min-[20rem]/page:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)_2.75rem] @min-[44rem]/page:table-row"
              >
                <th
                  role="rowheader"
                  scope="row"
                  className={
                    bodyCell +
                    " col-start-1 row-start-1 self-center text-left font-normal @min-[20rem]/page:row-span-3 @min-[44rem]/page:pl-4"
                  }
                >
                  <button
                    type="button"
                    className="group flex min-h-11 w-full min-w-0 items-center gap-1.5 rounded-lg py-0.5 text-left [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @min-[44rem]/page:gap-2.5"
                    aria-label={"View details for " + record.name}
                    aria-describedby={categoryId}
                    onClick={(event) =>
                      onAction("detail", record.id, event.currentTarget)
                    }
                  >
                    <ServiceIcon record={record} category={category} />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold group-hover:underline @min-[44rem]/page:text-sm">
                        {record.name}
                      </span>
                      {category && (
                        <span
                          id={categoryId}
                          className="mt-0.5 block text-xs text-muted-foreground"
                        >
                          {category.name}
                        </span>
                      )}
                    </span>
                  </button>
                </th>
                <td
                  role="cell"
                  className={
                    bodyCell +
                    " col-start-1 row-start-2 @min-[20rem]/page:col-start-2 @min-[20rem]/page:row-start-1 @min-[20rem]/page:self-end @min-[20rem]/page:text-right @min-[44rem]/page:text-left"
                  }
                >
                  <span className="block text-xs font-semibold tabular-nums [overflow-wrap:anywhere] @min-[44rem]/page:text-sm">
                    {price}
                    {currencyLabel && (
                      <span className="sr-only"> {currencyLabel}</span>
                    )}
                  </span>
                  <span className="sr-only text-xs text-muted-foreground @min-[44rem]/page:not-sr-only @min-[44rem]/page:block">
                    {frequencyLabels[record.billingFrequency]}
                  </span>
                  {isCostSort &&
                    missingRate &&
                    record.currency !== baseCurrency && (
                      <span className="mt-1 block text-xs text-muted-foreground [overflow-wrap:anywhere]">
                        No {record.currency} to {baseCurrency} rate
                      </span>
                    )}
                </td>
                <td
                  role="cell"
                  className={
                    bodyCell +
                    " col-start-1 row-start-3 @min-[20rem]/page:col-start-2 @min-[20rem]/page:row-start-2 @min-[20rem]/page:text-right @min-[44rem]/page:text-left"
                  }
                >
                  {nextBillingDate ? (
                    <time
                      dateTime={nextBillingDate}
                      title={billingDate ?? undefined}
                      className="block text-xs text-muted-foreground tabular-nums [overflow-wrap:anywhere] @min-[44rem]/page:text-sm @min-[44rem]/page:text-foreground"
                    >
                      {billingToday && (
                        <strong className="block text-primary">Today</strong>
                      )}
                      <span
                        className={cn(
                          "block",
                          billingToday &&
                            "sr-only text-xs text-muted-foreground @min-[44rem]/page:not-sr-only",
                        )}
                      >
                        {shortDate === billingDate ? (
                          billingDate
                        ) : (
                          <>
                            <span aria-hidden="true">{shortDate}</span>
                            <span className="sr-only">{billingDate}</span>
                          </>
                        )}
                      </span>
                    </time>
                  ) : (
                    <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere] @min-[44rem]/page:text-sm">
                      No upcoming date
                    </span>
                  )}
                </td>
                <td
                  role="cell"
                  className={cn(
                    bodyCell,
                    "col-start-1 row-start-4 @min-[20rem]/page:col-start-2 @min-[20rem]/page:row-start-3 @min-[20rem]/page:text-right @min-[44rem]/page:text-left",
                    record.status === "active" &&
                      "sr-only @min-[44rem]/page:not-sr-only @min-[44rem]/page:table-cell",
                  )}
                >
                  <StatusIndicator status={record.status} />
                </td>
                <td
                  role="cell"
                  className="col-start-2 row-span-4 row-start-1 self-center text-right @min-[20rem]/page:col-start-3 @min-[44rem]/page:pr-3"
                >
                  <RowActions record={record} onAction={onAction} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

import {
  Briefcase,
  CalendarX,
  CircleCheck,
  CirclePause,
  CircleX,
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

const statusIcons = {
  active: { icon: CircleCheck, className: "text-success" },
  paused: { icon: CirclePause, className: "text-warning" },
  cancelled: { icon: CircleX, className: "text-muted-foreground" },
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
}: {
  record: Readonly<Subscription>
  category?: Readonly<Category>
}) {
  const Icon = category ? categoryIcons[category.icon] : Shapes
  return (
    <span
      className="relative grid size-10 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground"
      aria-hidden="true"
    >
      <Icon size={18} strokeWidth={1.7} />
      {(record.color || category?.color) && (
        <span
          className="absolute right-1 bottom-1 size-2 rounded-full ring-1 ring-accent"
          style={{ backgroundColor: record.color ?? category?.color }}
        />
      )}
    </span>
  )
}

export function StatusIndicator({ status }: { status: SubscriptionStatus }) {
  const { icon: Icon, className } = statusIcons[status]
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium">
      <Icon size={15} className={className} aria-hidden="true" />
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
          className="size-11"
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

const headerCell = "px-2 py-3 text-left text-xs font-medium"
const bodyCell =
  "min-w-0 px-0 py-0 align-middle @min-[44rem]/page:px-2 @min-[44rem]/page:py-3"
const mobileLabel =
  "mb-0.5 block text-xs text-muted-foreground @min-[44rem]/page:hidden"

export function SubscriptionList({
  rows,
  baseCurrency,
  isCostSort,
  onAction,
}: {
  rows: readonly SubscriptionRow[]
  baseCurrency: CurrencyCode
  isCostSort: boolean
  onAction: OnSubscriptionAction
}) {
  const listId = useId()
  return (
    <div className="rounded-lg border bg-card text-card-foreground">
      <table
        role="table"
        className="block w-full border-collapse @min-[44rem]/page:table"
      >
        <caption className="sr-only">Subscriptions</caption>
        <thead
          role="rowgroup"
          className="sr-only text-muted-foreground @min-[44rem]/page:not-sr-only @min-[44rem]/page:table-header-group"
        >
          <tr role="row">
            <th
              role="columnheader"
              scope="col"
              className={headerCell + " pl-4"}
            >
              Service
            </th>
            <th
              role="columnheader"
              scope="col"
              className={headerCell + " @min-[44rem]/page:text-right"}
            >
              Price
            </th>
            <th role="columnheader" scope="col" className={headerCell}>
              Frequency
            </th>
            <th role="columnheader" scope="col" className={headerCell}>
              Next billing
            </th>
            <th role="columnheader" scope="col" className={headerCell}>
              Status
            </th>
            <th role="columnheader" scope="col" className={headerCell}>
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
            return (
              <tr
                key={record.id}
                role="row"
                className="relative grid grid-cols-2 gap-x-3 gap-y-3 px-4 py-4 @min-[44rem]/page:table-row"
              >
                <td
                  role="cell"
                  className={
                    bodyCell + " col-span-2 pr-11 @min-[44rem]/page:pl-4"
                  }
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ServiceIcon record={record} category={category} />
                    <button
                      type="button"
                      className="group flex min-h-11 min-w-0 flex-col justify-center gap-0.5 rounded py-0.5 text-left text-sm [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
                      aria-label={"View details for " + record.name}
                      aria-describedby={categoryId}
                      onClick={(event) =>
                        onAction("detail", record.id, event.currentTarget)
                      }
                    >
                      <span className="font-semibold group-hover:underline">
                        {record.name}
                      </span>
                      {category && (
                        <span
                          id={categoryId}
                          className="text-xs text-muted-foreground"
                        >
                          {category.name}
                        </span>
                      )}
                    </button>
                  </div>
                </td>
                <td
                  role="cell"
                  className={bodyCell + " @min-[44rem]/page:text-right"}
                >
                  <span className={mobileLabel} aria-hidden="true">
                    Price
                  </span>
                  <span className="block text-sm font-medium tabular-nums [overflow-wrap:anywhere]">
                    {price}
                  </span>
                  {currencyLabel && (
                    <span className="block text-xs text-muted-foreground">
                      {currencyLabel}
                    </span>
                  )}
                  {isCostSort &&
                    missingRate &&
                    record.currency !== baseCurrency && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        No {record.currency} to {baseCurrency} rate
                      </span>
                    )}
                </td>
                <td role="cell" className={bodyCell}>
                  <span className={mobileLabel} aria-hidden="true">
                    Frequency
                  </span>
                  <span className="text-sm">
                    {frequencyLabels[record.billingFrequency]}
                  </span>
                </td>
                <td role="cell" className={bodyCell}>
                  <span className={mobileLabel} aria-hidden="true">
                    Next billing
                  </span>
                  {nextBillingDate ? (
                    <time
                      dateTime={nextBillingDate}
                      className="text-sm tabular-nums"
                    >
                      {formatBillingDate(nextBillingDate)}
                    </time>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <CalendarX
                        size={14}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                      No upcoming date
                    </span>
                  )}
                </td>
                <td role="cell" className={bodyCell}>
                  <span className={mobileLabel} aria-hidden="true">
                    Status
                  </span>
                  <StatusIndicator status={record.status} />
                </td>
                <td
                  role="cell"
                  className="absolute top-3 right-2 @min-[44rem]/page:static @min-[44rem]/page:pr-2 @min-[44rem]/page:text-right"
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

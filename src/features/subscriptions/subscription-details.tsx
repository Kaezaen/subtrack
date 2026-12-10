import { cn } from "cn"
import { ArrowUpRight } from "lucide-react"
import { type ReactNode, useRef } from "react"
import { Link } from "react-router"
import { navigation } from "@/app/navigation"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { formatMinorUnits } from "@/domain/money"
import type { Category, Subscription } from "@/domain/schemas"
import {
  type Feedback,
  sheetLayout,
  SubscriptionFeedback,
} from "./subscription-controls"
import {
  actionLabels,
  type OnSubscriptionAction,
  ServiceIcon,
  StatusIndicator,
} from "./subscription-list"
import {
  formatBillingDate,
  formatPriceParts,
  frequencyLabels,
  lifecycleActions,
  subscriptionPreview,
} from "./subscription-model"

const timestampFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
})

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium tabular-nums [overflow-wrap:anywhere]">
        {children}
      </dd>
    </div>
  )
}

export function SubscriptionDetails({
  record,
  category,
  today,
  busy,
  editButtonId,
  feedback,
  onAction,
  onClose,
  onRestoreFocus,
}: {
  record: Readonly<Subscription>
  category?: Readonly<Category>
  today: string
  busy?: boolean
  editButtonId?: string
  feedback?: Feedback | null
  onAction?: OnSubscriptionAction
  onClose: () => void
  onRestoreFocus: () => void
}) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const preview = subscriptionPreview(record, today)
  const { price, currencyLabel } = formatPriceParts(
    record.amountMinor,
    record.currency,
  )
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <SheetContent
        side="bottom"
        className={cn(sheetLayout, "overflow-y-auto overscroll-contain")}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          titleRef.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onRestoreFocus()
        }}
      >
        <SheetHeader className="shrink-0 flex-row items-start gap-3 border-b px-4 py-4 pr-[64px] sm:px-6 sm:pr-[88px]">
          <ServiceIcon record={record} category={category} />
          <div className="min-w-0">
            <SheetTitle
              ref={titleRef}
              tabIndex={-1}
              className="rounded-sm text-xl font-semibold tracking-tight wrap-anywhere"
            >
              {record.name}
            </SheetTitle>
            <SheetDescription>Subscription details</SheetDescription>
          </div>
        </SheetHeader>
        <div className="min-w-0 shrink-0 space-y-5 p-4 sm:p-6">
          <dl className="grid grid-cols-2 gap-4">
            <Detail label="Price">
              {price}
              {currencyLabel && (
                <span className="text-muted-foreground"> {currencyLabel}</span>
              )}
            </Detail>
            <Detail label="Status">
              <StatusIndicator status={record.status} />
            </Detail>
            <Detail label="Billing frequency">
              {frequencyLabels[record.billingFrequency]}
            </Detail>
            <Detail label="Category">
              {category?.name ?? "Unknown category"}
            </Detail>
            <Detail label="First billing date">
              <time dateTime={record.firstBillingDate}>
                {formatBillingDate(record.firstBillingDate)}
              </time>
            </Detail>
            <Detail label="Next billing date">
              {preview?.nextBillingDate ? (
                <time dateTime={preview.nextBillingDate}>
                  {formatBillingDate(preview.nextBillingDate)}
                </time>
              ) : (
                "No upcoming date"
              )}
            </Detail>
          </dl>
          <div className="rounded-xl bg-secondary p-3 text-secondary-foreground sm:p-4">
            <h3 className="text-sm font-semibold">Recurring estimates</h3>
            {preview ? (
              <dl className="mt-2 grid grid-cols-2 gap-3">
                <Detail label="Monthly estimate">
                  {formatMinorUnits(preview.monthly, record.currency)}
                </Detail>
                <Detail label="Annual projection">
                  {formatMinorUnits(preview.annual, record.currency)}
                </Detail>
              </dl>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                Estimates are available for active subscriptions.
              </p>
            )}
          </div>
          {(record.paymentMethod || record.websiteUrl || record.notes) && (
            <dl className="space-y-4">
              {record.paymentMethod && (
                <Detail label="Payment method label">
                  {record.paymentMethod}
                </Detail>
              )}
              {record.websiteUrl && (
                <Detail label="Website">
                  <a
                    className="inline-flex min-h-11 max-w-full items-center gap-1 rounded underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
                    href={record.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="min-w-0">
                      {record.websiteUrl}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </span>
                    <ArrowUpRight
                      size={15}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                </Detail>
              )}
              {record.notes && (
                <Detail label="Notes">
                  <span className="whitespace-pre-wrap">{record.notes}</span>
                </Detail>
              )}
            </dl>
          )}
          <dl className="grid grid-cols-2 gap-4 border-t pt-4">
            <Detail label="Added">
              <time dateTime={record.createdAt}>
                {timestampFormatter.format(new Date(record.createdAt))}
              </time>
            </Detail>
            <Detail label="Last updated">
              <time dateTime={record.updatedAt}>
                {timestampFormatter.format(new Date(record.updatedAt))}
              </time>
            </Detail>
          </dl>
        </div>
        <SheetFooter className="shrink-0 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          {onAction ? (
            <>
              <SubscriptionFeedback feedback={feedback ?? null} />
              <p className="text-xs text-muted-foreground">
                Status changes apply only in Subtrack. Manage billing directly
                with your service provider.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  id={editButtonId}
                  className="h-auto min-h-11 grow whitespace-normal sm:grow-0"
                  onClick={(event) =>
                    onAction("edit", record.id, event.currentTarget)
                  }
                  aria-disabled={busy}
                >
                  Edit subscription
                </Button>
                {lifecycleActions(record.status).map((action) => (
                  <Button
                    key={action}
                    variant="outline"
                    className="h-auto min-h-11 grow whitespace-normal sm:grow-0"
                    aria-disabled={busy}
                    onClick={(event) =>
                      onAction(action, record.id, event.currentTarget)
                    }
                  >
                    {actionLabels[action]}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <Button asChild variant="outline" className="min-h-11 self-start">
              <Link to={navigation.subscriptions.path}>
                Manage subscriptions
              </Link>
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

import { ListChecks, ListFilter, Plus, Search, SearchX } from "lucide-react"
import { useId, useMemo, useRef, useState } from "react"
import { useStore } from "zustand"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { type SubscriptionCreateInput } from "@/domain/schemas"
import { useBillingDay } from "@/features/spending/use-billing-day"
import { domainStore } from "@/state/browser-domain-store"
import type { DomainStore } from "@/state/domain-store"
import { ConfirmationDialog } from "./confirmation-dialog"
import {
  type Feedback,
  Field,
  fieldControl,
  SubscriptionFeedback,
} from "./subscription-controls"
import { SubscriptionDetails } from "./subscription-details"
import { SubscriptionForm } from "./subscription-form"
import {
  type OnSubscriptionAction,
  SubscriptionList,
} from "./subscription-list"
import {
  defaultFilters,
  frequencyLabels,
  getSubscriptionRows,
  isRecurringCostSort,
  isSubscriptionSort,
  sortOptions,
  statusLabels,
} from "./subscription-model"

const receiptVerbs = {
  add: "added",
  edit: "updated",
  pause: "paused",
  reactivate: "reactivated",
  cancel: "cancelled",
  delete: "deleted",
}

type Panel = { kind: "create" } | { kind: "edit" | "detail"; id: string }
type Confirmation = { kind: "delete" | "cancel"; id: string; name: string }

function receipt(action: keyof typeof receiptVerbs, saved: boolean) {
  return {
    message:
      "Subscription " +
      receiptVerbs[action] +
      (saved ? "." : " for this session only."),
  }
}

export function SubscriptionsPage({
  store = domainStore,
  today: referenceDate,
}: {
  store?: DomainStore
  today?: string
}) {
  const billingDay = useBillingDay()
  const today = referenceDate ?? billingDay
  const { subscriptions, categories, settings } = useStore(
    store,
    (state) => state.data,
  )
  const [filters, setFilters] = useState(defaultFilters)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [confirmationError, setConfirmationError] = useState("")
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const addButton = useRef<HTMLButtonElement>(null)
  const panelTrigger = useRef<HTMLElement | null>(null)
  const confirmTrigger = useRef<HTMLElement | null>(null)
  const prefix = useId()
  const rows = useMemo(
    () =>
      getSubscriptionRows(subscriptions, categories, settings, filters, today),
    [subscriptions, categories, settings, filters, today],
  )
  const record =
    panel && panel.kind !== "create"
      ? subscriptions.find(({ id }) => id === panel.id)
      : undefined
  const category = categories.find(({ id }) => id === record?.categoryId)
  const filterCount = [
    filters.status,
    filters.category,
    filters.frequency,
    filters.sort !== defaultFilters.sort,
  ].filter(Boolean).length
  const count =
    rows.length === subscriptions.length
      ? subscriptions.length +
        (subscriptions.length === 1 ? " subscription" : " subscriptions")
      : rows.length + " of " + subscriptions.length + " subscriptions"
  const isCostSort = isRecurringCostSort(filters.sort)

  function restoreFocus(trigger: HTMLElement | null) {
    requestAnimationFrame(() => {
      if (document.activeElement?.closest('[role="menu"][data-state="open"]')) {
        return
      }
      if (trigger?.isConnected && !trigger.closest("[aria-hidden=true]")) {
        trigger.focus()
        return
      }
      const fallback =
        document.getElementById(prefix + "-details-edit") ?? addButton.current
      if (!fallback?.closest("[aria-hidden=true]")) fallback?.focus()
    })
  }

  function resetFilters() {
    setFilters(defaultFilters)
    document.getElementById(prefix + "-search")?.focus()
  }

  function restorePanelFocus() {
    restoreFocus(panelTrigger.current)
  }

  function openAdd(trigger: HTMLElement) {
    panelTrigger.current = trigger
    setFeedback(null)
    setPanel({ kind: "create" })
  }

  async function save(input: SubscriptionCreateInput) {
    const state = store.getState()
    const result =
      panel?.kind === "edit"
        ? await state.updateSubscription(panel.id, {
            ...input,
            paymentMethod: input.paymentMethod ?? null,
            websiteUrl: input.websiteUrl ?? null,
            notes: input.notes ?? null,
            color: input.color ?? null,
          })
        : await state.addSubscription(input)
    if (!result.ok) return result.message
    setFeedback(receipt(panel?.kind === "edit" ? "edit" : "add", result.saved))
    setPanel(null)
  }

  async function changeStatus(
    action: "pause" | "reactivate",
    id: string,
    trigger: HTMLElement,
  ) {
    busyRef.current = true
    setBusy(true)
    try {
      const result = await store
        .getState()
        .changeSubscriptionStatus(id, action === "pause" ? "paused" : "active")
      setFeedback(
        result.ok
          ? receipt(action, result.saved)
          : { message: result.message, error: true },
      )
    } finally {
      busyRef.current = false
      setBusy(false)
      restoreFocus(trigger)
    }
  }

  const handleAction: OnSubscriptionAction = (action, id, trigger) => {
    if (busyRef.current) return
    if (action === "detail" || action === "edit") {
      if (!panel) panelTrigger.current = trigger
      setFeedback(null)
      setPanel({ kind: action, id })
    } else if (action === "delete" || action === "cancel") {
      const target = subscriptions.find(
        (subscription) => subscription.id === id,
      )
      if (!target) return
      confirmTrigger.current = trigger
      setConfirmationError("")
      setConfirmation({ kind: action, id, name: target.name })
    } else {
      void changeStatus(action, id, trigger)
    }
  }

  async function confirm() {
    if (!confirmation || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setConfirmationError("")
    try {
      const state = store.getState()
      const result =
        confirmation.kind === "delete"
          ? await state.deleteSubscription(confirmation.id)
          : await state.changeSubscriptionStatus(confirmation.id, "cancelled")
      if (!result.ok) {
        setConfirmationError(result.message)
        return
      }
      setFeedback(receipt(confirmation.kind, result.saved))
      if (confirmation.kind === "delete" && record?.id === confirmation.id)
        setPanel(null)
      setConfirmation(null)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Subscriptions"
        supportingInformation={<span aria-live="polite">{count}</span>}
        actions={
          <Button
            ref={addButton}
            className="h-auto min-h-11 min-w-0 text-xs whitespace-normal wrap-anywhere sm:text-sm"
            onClick={(event) => openAdd(event.currentTarget)}
          >
            <Plus aria-hidden="true" data-icon="inline-start" />
            Add subscription
          </Button>
        }
      />
      <div className="-mt-2 flex w-full max-w-[67.5rem] min-w-0 flex-col gap-3">
        <SubscriptionFeedback
          feedback={panel?.kind === "detail" ? null : feedback}
        />
        {subscriptions.length > 0 && (
          <div role="group" aria-label="Find subscriptions" className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <div className="relative min-w-0 max-w-[26.25rem] flex-[1_1_min(100%,8rem)]">
                <label htmlFor={prefix + "-search"} className="sr-only">
                  Search subscriptions
                </label>
                <Search
                  size={16}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3.5 left-3 text-muted-foreground"
                />
                <input
                  id={prefix + "-search"}
                  name="query"
                  className={fieldControl + " pl-9"}
                  type="search"
                  placeholder="Search subscriptions"
                  value={filters.query}
                  onChange={(event) =>
                    setFilters({ ...filters, query: event.target.value })
                  }
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                aria-expanded={filtersOpen}
                aria-controls={prefix + "-filters"}
                onClick={() => setFiltersOpen(!filtersOpen)}
              >
                <ListFilter aria-hidden="true" />
                Filters{filterCount > 0 ? ` (${filterCount})` : ""}
              </Button>
              {(filterCount > 0 || filters.query) && rows.length > 0 && (
                <Button
                  type="button"
                  className="min-h-11 text-primary"
                  variant="ghost"
                  onClick={resetFilters}
                >
                  Reset filters
                </Button>
              )}
            </div>
            <div
              id={prefix + "-filters"}
              hidden={!filtersOpen}
              className="pt-3"
            >
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] items-start gap-3 rounded-xl bg-card p-3">
                <Field id={prefix + "-status"} label="Status">
                  <select
                    id={prefix + "-status"}
                    className={fieldControl}
                    value={filters.status}
                    onChange={(event) =>
                      setFilters({ ...filters, status: event.target.value })
                    }
                  >
                    <option value="">All statuses</option>
                    {Object.entries(statusLabels).map(([status, label]) => (
                      <option key={status} value={status}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id={prefix + "-category"} label="Category">
                  <select
                    id={prefix + "-category"}
                    className={fieldControl}
                    value={filters.category}
                    onChange={(event) =>
                      setFilters({ ...filters, category: event.target.value })
                    }
                  >
                    <option value="">All categories</option>
                    {categories.map(({ id, name }) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id={prefix + "-frequency"} label="Billing frequency">
                  <select
                    id={prefix + "-frequency"}
                    className={fieldControl}
                    value={filters.frequency}
                    onChange={(event) =>
                      setFilters({ ...filters, frequency: event.target.value })
                    }
                  >
                    <option value="">All frequencies</option>
                    {Object.entries(frequencyLabels).map(
                      ([frequency, label]) => (
                        <option key={frequency} value={frequency}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </Field>
                <Field id={prefix + "-sort"} label="Sort by">
                  <select
                    id={prefix + "-sort"}
                    className={fieldControl}
                    value={filters.sort}
                    onChange={(event) => {
                      const { value } = event.target
                      if (isSubscriptionSort(value))
                        setFilters({ ...filters, sort: value })
                    }}
                  >
                    {Object.entries(sortOptions).map(([sort, label]) => (
                      <option key={sort} value={sort}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>
          </div>
        )}
        {isCostSort && rows.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Sorted by monthly cost in {settings.baseCurrency}. Active
            subscriptions without a rate follow comparable costs. Inactive
            subscriptions appear last.
          </p>
        )}
        {rows.length > 0 ? (
          <SubscriptionList
            rows={rows}
            today={today}
            baseCurrency={settings.baseCurrency}
            isCostSort={isCostSort}
            onAction={handleAction}
          />
        ) : (
          <div className="rounded-[1.375rem] bg-card p-(--panel-spacing) text-card-foreground">
            {subscriptions.length === 0 ? (
              <EmptyState
                icon={ListChecks}
                title="No subscriptions yet"
                description="Add a service to track its price and next billing date."
              />
            ) : (
              <EmptyState
                icon={SearchX}
                title="No matching subscriptions"
                description="Try a different search term or reset your filters."
                action={
                  <Button
                    variant="outline"
                    className="min-h-11"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </Button>
                }
              />
            )}
          </div>
        )}
      </div>
      {panel &&
        (panel.kind === "create" || (panel.kind === "edit" && record)) && (
          <SubscriptionForm
            key={record?.id ?? "create"}
            record={record}
            categories={categories}
            baseCurrency={settings.baseCurrency}
            today={today}
            onSave={save}
            onClose={() => setPanel(null)}
            onRestoreFocus={restorePanelFocus}
          />
        )}
      {panel?.kind === "detail" && record && (
        <SubscriptionDetails
          record={record}
          category={category}
          today={today}
          busy={busy}
          editButtonId={prefix + "-details-edit"}
          feedback={feedback}
          onAction={handleAction}
          onClose={() => {
            if (!busyRef.current) setPanel(null)
          }}
          onRestoreFocus={restorePanelFocus}
        />
      )}
      {confirmation && (
        <ConfirmationDialog
          title={
            confirmation.kind === "delete"
              ? "Delete subscription?"
              : "Cancel subscription?"
          }
          description={
            confirmation.kind === "delete"
              ? "Delete the local record for “" +
                confirmation.name +
                "”? Manage billing directly with your service provider."
              : "Mark “" +
                confirmation.name +
                "” as cancelled in Subtrack and remove it from forecasts. Manage billing directly with your service provider."
          }
          confirmLabel={
            confirmation.kind === "delete"
              ? "Delete subscription"
              : "Cancel subscription"
          }
          dismissLabel="Keep subscription"
          pending={busy}
          error={confirmationError}
          onConfirm={() => void confirm()}
          onDismiss={() => setConfirmation(null)}
          onRestoreFocus={() => restoreFocus(confirmTrigger.current)}
        />
      )}
    </>
  )
}

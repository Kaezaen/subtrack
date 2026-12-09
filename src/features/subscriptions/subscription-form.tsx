import { cn } from "cn"
import { ChevronDown } from "lucide-react"
import { type FormEvent, useEffect, useId, useRef, useState } from "react"
import { useBlocker } from "react-router"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  type CurrencyCode,
  currencyCodes,
  currencyFractionDigits,
} from "@/domain/currencies"
import { formatMinorUnits } from "@/domain/money"
import {
  billingDateSchema,
  billingFrequencies,
  billingFrequencySchema,
  currencyCodeSchema,
  type Category,
  type Subscription,
  type SubscriptionCreateInput,
} from "@/domain/schemas"
import { ConfirmationDialog } from "./confirmation-dialog"
import { Field, fieldControl, sheetLayout } from "./subscription-controls"
import {
  type Draft,
  type DraftField,
  type FieldErrors,
  initialDraft,
  optionalFields,
  validateDraft,
} from "./subscription-form-model"
import {
  formatBillingDate,
  frequencyLabels,
  parsePrice,
  subscriptionPreview,
} from "./subscription-model"

const accentSwatches = {
  "#8B5367": "Rose",
  "#496491": "Blue",
  "#426C59": "Green",
  "#71547B": "Violet",
  "#8B5E3C": "Ochre",
  "#356A73": "Teal",
}

export function SubscriptionForm({
  record,
  baseCurrency,
  today,
  categories,
  onSave,
  onClose,
  onRestoreFocus,
}: {
  record?: Readonly<Subscription>
  baseCurrency: CurrencyCode
  today: string
  categories: readonly Readonly<Category>[]
  onSave: (input: SubscriptionCreateInput) => Promise<string | undefined>
  onClose: () => void
  onRestoreFocus: () => void
}) {
  const prefix = useId()
  const [initial] = useState(() =>
    initialDraft(record, baseCurrency, today, categories),
  )
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saveError, setSaveError] = useState("")
  const [pending, setPending] = useState(false)
  const [additional, setAdditional] = useState(() =>
    optionalFields.some((field) => Boolean(initial[field])),
  )
  const [discardOpen, setDiscardOpen] = useState(false)
  const pendingRef = useRef(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const discardTrigger = useRef<HTMLElement | null>(null)
  const dirty = (Object.keys(initial) as DraftField[]).some(
    (field) => initial[field] !== draft[field],
  )
  const navigation = useBlocker(dirty)
  const status = record?.status ?? "active"
  const price = parsePrice(draft.price, draft.currency)
  const wholeUnits = currencyFractionDigits[draft.currency] === 0
  const priceHint = wholeUnits
    ? "Use whole units, such as 1200."
    : "Up to 2 decimal places, such as 12.50."
  const dateValid = billingDateSchema.safeParse(draft.firstBillingDate).success
  const preview =
    "amountMinor" in price && dateValid
      ? subscriptionPreview(
          {
            amountMinor: price.amountMinor,
            firstBillingDate: draft.firstBillingDate,
            billingFrequency: draft.billingFrequency,
            status,
          },
          today,
        )
      : null

  useEffect(() => {
    if (!dirty) return
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [dirty])

  function fieldId(field: DraftField) {
    return prefix + "-" + field
  }

  function fieldProps(field: DraftField, hint?: string) {
    return { id: fieldId(field), hint, error: errors[field] }
  }

  function controlProps(field: DraftField, hasHint = false) {
    const id = fieldId(field)
    const descriptions = [
      hasHint && id + "-hint",
      errors[field] && id + "-error",
    ].filter(Boolean)
    return {
      id,
      name: field,
      className: fieldControl,
      "aria-invalid": Boolean(errors[field]) || undefined,
      "aria-describedby": descriptions.join(" ") || undefined,
    }
  }
  const priceFeedbackId = fieldId("price") + "-feedback"

  function change<K extends DraftField>(field: K, value: Draft[K]) {
    setDraft((previous) => ({ ...previous, [field]: value }))
    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
      ...(field === "currency" ? { price: undefined } : {}),
    }))
    setSaveError("")
  }

  function requestClose() {
    if (pendingRef.current) return
    if (dirty) {
      discardTrigger.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null
      setDiscardOpen(true)
    } else {
      onClose()
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pendingRef.current) return
    const { errors: nextErrors, input } = validateDraft(
      draft,
      status,
      categories,
    )
    setErrors(nextErrors)
    setSaveError("")
    if (!input) {
      const first = (Object.keys(initial) as DraftField[]).find(
        (field) => nextErrors[field],
      )
      if (optionalFields.some((field) => nextErrors[field])) setAdditional(true)
      if (first)
        requestAnimationFrame(() =>
          document.getElementById(fieldId(first))?.focus(),
        )
      return
    }
    pendingRef.current = true
    setPending(true)
    try {
      const error = await onSave(input)
      if (error) setSaveError(error)
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) requestClose()
      }}
    >
      <SheetContent
        ref={sheetRef}
        className={sheetLayout}
        onOpenAutoFocus={(event) => {
          if (!window.matchMedia?.("(pointer: coarse)").matches) return
          const closeButton =
            sheetRef.current?.querySelector<HTMLButtonElement>(
              '[data-slot="sheet-close"]',
            )
          if (!closeButton) return
          event.preventDefault()
          closeButton.focus()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onRestoreFocus()
        }}
      >
        <SheetHeader className="shrink-0 border-b px-4 py-4 pr-16 sm:px-6 sm:pr-16">
          <SheetTitle className="text-xl font-semibold tracking-tight">
            {record ? "Edit subscription" : "Add subscription"}
          </SheetTitle>
          <SheetDescription>
            Enter the price and billing schedule for this service.
          </SheetDescription>
        </SheetHeader>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={submit}
        >
          <div className="min-h-0 flex-1 scroll-py-3 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6">
            <Field {...fieldProps("name")} label="Service name">
              <input
                {...controlProps("name")}
                value={draft.name}
                required
                autoComplete="off"
                onChange={(event) => change("name", event.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 items-start gap-4">
              <Field id={fieldId("price")} label="Price">
                <input
                  {...controlProps("price")}
                  aria-describedby={priceFeedbackId}
                  inputMode={wholeUnits ? "numeric" : "decimal"}
                  value={draft.price}
                  required
                  autoComplete="off"
                  onChange={(event) => change("price", event.target.value)}
                />
              </Field>
              <Field {...fieldProps("currency")} label="Currency">
                <select
                  {...controlProps(
                    "currency",
                    draft.currency !== initial.currency,
                  )}
                  value={draft.currency}
                  required
                  onChange={(event) =>
                    change(
                      "currency",
                      currencyCodeSchema.parse(event.target.value),
                    )
                  }
                >
                  {currencyCodes.map((currency) => (
                    <option key={currency}>{currency}</option>
                  ))}
                </select>
              </Field>
              <p
                id={priceFeedbackId}
                aria-live="polite"
                className={cn(
                  "col-span-2 -mt-2 min-h-[2lh] text-xs",
                  errors.price ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {errors.price ?? priceHint}
              </p>
              {draft.currency !== initial.currency && (
                <p
                  id={fieldId("currency") + "-hint"}
                  className="col-span-2 text-xs text-muted-foreground"
                >
                  The price has not been converted. Review the amount in{" "}
                  {draft.currency}.
                </p>
              )}
              <Field
                {...fieldProps("billingFrequency")}
                label="Billing frequency"
              >
                <select
                  {...controlProps("billingFrequency")}
                  value={draft.billingFrequency}
                  required
                  onChange={(event) =>
                    change(
                      "billingFrequency",
                      billingFrequencySchema.parse(event.target.value),
                    )
                  }
                >
                  {billingFrequencies.map((frequency) => (
                    <option key={frequency} value={frequency}>
                      {frequencyLabels[frequency]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field {...fieldProps("categoryId")} label="Category">
                <select
                  {...controlProps("categoryId")}
                  value={draft.categoryId}
                  required
                  onChange={(event) => change("categoryId", event.target.value)}
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                className="col-span-2"
                {...fieldProps(
                  "firstBillingDate",
                  record
                    ? "Changing this date updates the recurring billing schedule."
                    : undefined,
                )}
                label="First billing date"
              >
                <input
                  {...controlProps("firstBillingDate", Boolean(record))}
                  type="date"
                  value={draft.firstBillingDate}
                  required
                  onChange={(event) =>
                    change("firstBillingDate", event.target.value)
                  }
                />
              </Field>
            </div>
            <section
              aria-labelledby={prefix + "-preview-title"}
              className="rounded-lg border bg-muted/40 p-3 sm:p-4"
            >
              <h3
                id={prefix + "-preview-title"}
                className="text-sm font-semibold"
              >
                Billing preview
              </h3>
              {preview ? (
                <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">
                      Monthly estimate
                    </dt>
                    <dd className="font-medium tabular-nums [overflow-wrap:anywhere]">
                      {formatMinorUnits(preview.monthly, draft.currency)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">
                      Annual projection
                    </dt>
                    <dd className="font-medium tabular-nums [overflow-wrap:anywhere]">
                      {formatMinorUnits(preview.annual, draft.currency)}
                    </dd>
                  </div>
                  <div className="col-span-2 border-t pt-2 sm:col-span-1 sm:border-0 sm:pt-0">
                    <dt className="text-xs text-muted-foreground">
                      Next billing
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {preview.nextBillingDate
                        ? formatBillingDate(preview.nextBillingDate)
                        : "No upcoming date"}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">
                  {status === "active"
                    ? "Enter a valid price and first billing date to see estimates."
                    : "Estimates are available for active subscriptions."}
                </p>
              )}
            </section>
            <div className="border-t pt-2">
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 px-2"
                aria-expanded={additional}
                aria-controls={prefix + "-additional"}
                onClick={() => setAdditional(!additional)}
              >
                <ChevronDown
                  aria-hidden="true"
                  className={additional ? "rotate-180" : undefined}
                />
                Additional details
              </Button>
              <div
                id={prefix + "-additional"}
                hidden={!additional}
                className="space-y-4 pt-2"
              >
                <Field
                  {...fieldProps(
                    "paymentMethod",
                    "Use a label such as Personal Visa. Keep card and account details out.",
                  )}
                  label="Payment method label"
                >
                  <input
                    {...controlProps("paymentMethod", true)}
                    value={draft.paymentMethod}
                    autoComplete="off"
                    onChange={(event) =>
                      change("paymentMethod", event.target.value)
                    }
                  />
                </Field>
                <Field {...fieldProps("websiteUrl")} label="Website URL">
                  <input
                    {...controlProps("websiteUrl")}
                    type="url"
                    value={draft.websiteUrl}
                    autoComplete="off"
                    placeholder="https://example.com"
                    onChange={(event) =>
                      change("websiteUrl", event.target.value)
                    }
                  />
                </Field>
                <Field {...fieldProps("notes")} label="Notes">
                  <textarea
                    {...controlProps("notes")}
                    rows={3}
                    value={draft.notes}
                    onChange={(event) => change("notes", event.target.value)}
                  />
                </Field>
                <Field {...fieldProps("color")} label="Accent color">
                  <select
                    {...controlProps("color")}
                    value={draft.color}
                    onChange={(event) => change("color", event.target.value)}
                  >
                    <option value="">Category default</option>
                    {Object.entries(accentSwatches).map(([color, label]) => (
                      <option value={color} key={color}>
                        {label}
                      </option>
                    ))}
                    {initial.color &&
                      !Object.hasOwn(accentSwatches, initial.color) && (
                        <option value={initial.color}>
                          Current custom color
                        </option>
                      )}
                  </select>
                </Field>
              </div>
            </div>
          </div>
          <SheetFooter className="shrink-0 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
            {saveError && (
              <p role="alert" className="text-sm text-destructive">
                {saveError}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 grow sm:grow-0"
                onClick={requestClose}
                disabled={pending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="min-h-11 grow sm:grow-0"
                disabled={pending}
              >
                {pending
                  ? "Saving…"
                  : record
                    ? "Save changes"
                    : "Add subscription"}
              </Button>
            </div>
          </SheetFooter>
        </form>
        {(discardOpen || navigation.state === "blocked") && (
          <ConfirmationDialog
            title="Discard changes?"
            description="The edits in this form will be lost."
            dismissLabel="Keep editing"
            confirmLabel="Discard changes"
            pending={pending}
            onConfirm={() => {
              if (navigation.state === "blocked") navigation.proceed()
              else onClose()
            }}
            onDismiss={() => {
              if (navigation.state === "blocked") navigation.reset()
              setDiscardOpen(false)
            }}
            onRestoreFocus={() =>
              requestAnimationFrame(() =>
                (
                  discardTrigger.current ??
                  document.getElementById(fieldId("name"))
                )?.focus(),
              )
            }
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

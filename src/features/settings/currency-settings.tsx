import { type FormEvent, useId, useMemo, useRef, useState } from "react"
import { useStore } from "zustand"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import { type CurrencyCode, currencyCodes } from "@/domain/currencies"
import {
  currencyCodeSchema,
  defaultWeekStart,
  exchangeRateSchema,
  type WeekStart,
  weekStartSchema,
} from "@/domain/schemas"
import { ConfirmationDialog } from "@/features/subscriptions/confirmation-dialog"
import {
  Field,
  fieldControl,
} from "@/features/subscriptions/subscription-controls"
import type { DomainState, DomainStore } from "@/state/domain-store"
import { SettingsSectionHeading, settingsSections } from "./settings-sections"

const currencyNames = new Intl.DisplayNames("en", { type: "currency" })
const weekStartLabels: Record<WeekStart, string> = {
  sunday: "Sunday",
  monday: "Monday",
}
const panelClass = "max-w-3xl [--card-spacing:var(--panel-spacing)]"

type SettingsResult = Awaited<ReturnType<DomainState["updatePreferences"]>>
type RunSettingsMutation = (
  mutate: () => Promise<SettingsResult>,
) => Promise<SettingsResult | undefined>
type Feedback = { message: string; error?: boolean }

function getFeedback(
  result: SettingsResult,
  saved: string,
  session: string,
): Feedback {
  if (!result.ok) return { message: result.message, error: true }
  return { message: result.saved ? saved : session }
}

function SettingsFeedback({ feedback }: { feedback: Feedback | null }) {
  return (
    <p
      role="status"
      aria-atomic="true"
      className={
        feedback
          ? `text-sm ${feedback.error ? "text-destructive" : "text-muted-foreground"}`
          : "sr-only"
      }
    >
      {feedback?.message}
    </p>
  )
}

export function CurrencySettings({ store }: { store: DomainStore }) {
  const settings = useStore(store, (state) => state.data.settings)
  const { baseCurrency, exchangeRates, weekStart = defaultWeekStart } = settings
  const id = useId()
  const baseSelect = useRef<HTMLSelectElement>(null)
  const [candidate, setCandidate] = useState<CurrencyCode | null>(null)
  const [confirmationError, setConfirmationError] = useState("")
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  const rateCount = Object.keys(exchangeRates).length

  const runMutation: RunSettingsMutation = async (mutate) => {
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    try {
      return await mutate()
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  async function changeBaseCurrency(currency: CurrencyCode) {
    setFeedback(null)
    setConfirmationError("")
    const result = await runMutation(() =>
      store.getState().updatePreferences({ baseCurrency: currency }),
    )
    if (!result) return
    if (!result.ok && candidate) {
      setConfirmationError(result.message)
      return
    }
    setCandidate(null)
    setFeedback(
      getFeedback(
        result,
        `Default currency changed to ${currency}.`,
        `Default currency changed to ${currency} for this session only.`,
      ),
    )
  }

  function requestBaseCurrency(value: string) {
    const currency = currencyCodeSchema.safeParse(value)
    if (
      !currency.success ||
      currency.data === baseCurrency ||
      pendingRef.current
    )
      return
    if (rateCount) {
      setConfirmationError("")
      setCandidate(currency.data)
    } else {
      void changeBaseCurrency(currency.data)
    }
  }

  async function changeWeekStart(value: string) {
    const start = weekStartSchema.safeParse(value)
    if (!start.success || start.data === weekStart || pendingRef.current) return
    setFeedback(null)
    const result = await runMutation(() =>
      store.getState().updatePreferences({ weekStart: start.data }),
    )
    if (!result) return
    const day = weekStartLabels[start.data]
    setFeedback(
      getFeedback(
        result,
        `Calendar week starts on ${day}.`,
        `Calendar week starts on ${day} for this session only.`,
      ),
    )
  }

  return (
    <>
      <section aria-labelledby={settingsSections.currency.id}>
        <Card className={panelClass}>
          <CardHeader>
            <SettingsSectionHeading id={settingsSections.currency.id}>
              Currency and regional preferences
            </SettingsSectionHeading>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id={id + "-base"}
                label="Default currency"
                hint="Used for totals and cost comparisons."
              >
                <select
                  id={id + "-base"}
                  ref={baseSelect}
                  className={fieldControl}
                  aria-describedby={id + "-base-hint"}
                  aria-disabled={pending}
                  value={baseCurrency}
                  onChange={(event) => requestBaseCurrency(event.target.value)}
                >
                  <CurrencyOptions />
                </select>
              </Field>
              <Field id={id + "-week"} label="Calendar week starts on">
                <select
                  id={id + "-week"}
                  className={fieldControl}
                  aria-disabled={pending}
                  value={weekStart}
                  onChange={(event) => void changeWeekStart(event.target.value)}
                >
                  <option value="sunday">Sunday</option>
                  <option value="monday">Monday</option>
                </select>
              </Field>
            </div>
            <SettingsFeedback feedback={feedback} />
          </CardContent>
        </Card>
      </section>
      <ManualExchangeRates
        key={baseCurrency}
        settings={settings}
        store={store}
        pending={pending}
        runMutation={runMutation}
      />
      {candidate && (
        <ConfirmationDialog
          title="Change default currency?"
          description={`Changing from ${baseCurrency} to ${candidate} clears ${rateCount} manual ${rateCount === 1 ? "rate" : "rates"}. Your original subscription amounts and currencies stay the same.`}
          confirmLabel="Change currency"
          dismissLabel="Keep current currency"
          pending={pending}
          error={confirmationError}
          onConfirm={() => void changeBaseCurrency(candidate)}
          onDismiss={() => setCandidate(null)}
          onRestoreFocus={() => baseSelect.current?.focus()}
        />
      )}
    </>
  )
}

function CurrencyOptions({ exclude }: { exclude?: CurrencyCode }) {
  return currencyCodes
    .filter((currency) => currency !== exclude)
    .map((currency) => (
      <option key={currency} value={currency}>
        {currency} – {currencyNames.of(currency)}
      </option>
    ))
}

function ManualExchangeRates({
  settings: { baseCurrency, exchangeRates },
  store,
  pending,
  runMutation,
}: {
  settings: DomainState["data"]["settings"]
  store: DomainStore
  pending: boolean
  runMutation: RunSettingsMutation
}) {
  const subscriptions = useStore(store, (state) => state.data.subscriptions)
  const id = useId()
  const sourceSelect = useRef<HTMLSelectElement>(null)
  const rateInput = useRef<HTMLInputElement>(null)
  const [source, setSource] = useState<CurrencyCode | "">("")
  const [draft, setDraft] = useState<string | null>(null)
  const [sourceError, setSourceError] = useState<string>()
  const [rateError, setRateError] = useState<string>()
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const value = draft ?? (source ? (exchangeRates[source] ?? "") : "")
  const usedCurrencies = useMemo(() => {
    const used = new Map<CurrencyCode, boolean>()
    for (const { currency, status } of subscriptions) {
      if (!used.has(currency) || status === "active") {
        used.set(currency, status === "active")
      }
    }
    return used
  }, [subscriptions])
  const listedCurrencies = currencyCodes.filter(
    (currency) =>
      usedCurrencies.has(currency) || exchangeRates[currency] !== undefined,
  )

  function chooseSource(currency: CurrencyCode | "") {
    setSource(currency)
    setDraft(null)
    setSourceError(undefined)
    setRateError(undefined)
    setFeedback(null)
  }

  async function saveRate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setFeedback(null)
    setSourceError(undefined)
    setRateError(undefined)
    const currency = currencyCodeSchema.safeParse(source)
    if (!currency.success || currency.data === baseCurrency) {
      setSourceError("Choose a source currency.")
      sourceSelect.current?.focus()
      return
    }
    const rate = exchangeRateSchema.safeParse(value.trim())
    if (!rate.success) {
      setRateError(
        rate.error.issues[0]?.message ?? "Enter a positive decimal rate.",
      )
      rateInput.current?.focus()
      return
    }
    const result = await runMutation(() =>
      store.getState().setExchangeRate(currency.data, rate.data),
    )
    if (!result) return
    if (result.ok) setDraft(null)
    setFeedback(
      getFeedback(
        result,
        `${currency.data} rate saved.`,
        `${currency.data} rate applied for this session only.`,
      ),
    )
  }

  async function removeRate(currency: CurrencyCode) {
    if (pending) return
    setFeedback(null)
    const result = await runMutation(() =>
      store.getState().removeExchangeRate(currency),
    )
    if (!result) return
    if (result.ok) {
      if (source === currency) chooseSource(currency)
      sourceSelect.current?.focus()
    }
    setFeedback(
      getFeedback(
        result,
        `${currency} rate removed.`,
        `${currency} rate removed for this session only.`,
      ),
    )
  }

  return (
    <section aria-labelledby={settingsSections.exchangeRates.id}>
      <Card className={panelClass}>
        <CardHeader>
          <SettingsSectionHeading id={settingsSections.exchangeRates.id}>
            Manual exchange rates
          </SettingsSectionHeading>
          <CardDescription className="max-w-prose">
            Enter how many{" "}
            <strong className="font-semibold text-foreground">
              {baseCurrency}
            </strong>{" "}
            equal one unit of another currency. Rates stay fixed until you
            update them.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <form
            noValidate
            onSubmit={saveRate}
            className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
          >
            <Field
              id={id + "-source"}
              label="Source currency"
              error={sourceError}
            >
              <select
                id={id + "-source"}
                ref={sourceSelect}
                className={fieldControl}
                required
                aria-invalid={Boolean(sourceError) || undefined}
                aria-describedby={
                  sourceError ? id + "-source-error" : undefined
                }
                aria-disabled={pending}
                value={source}
                onChange={(event) => {
                  if (pending) return
                  const currency = currencyCodeSchema.safeParse(
                    event.target.value,
                  )
                  chooseSource(currency.success ? currency.data : "")
                }}
              >
                <option value="">Choose a currency</option>
                <CurrencyOptions exclude={baseCurrency} />
              </select>
            </Field>
            <Field
              id={id + "-rate"}
              label="Exchange rate"
              hint={
                source
                  ? `Value of 1 ${source} in ${baseCurrency}.`
                  : `Enter a positive decimal in ${baseCurrency}.`
              }
              error={rateError}
            >
              <input
                id={id + "-rate"}
                ref={rateInput}
                className={fieldControl + " tabular-nums"}
                autoComplete="off"
                required
                readOnly={pending}
                inputMode="decimal"
                aria-invalid={Boolean(rateError) || undefined}
                aria-describedby={
                  id +
                  "-rate-hint" +
                  (rateError ? " " + id + "-rate-error" : "")
                }
                value={value}
                onChange={(event) => {
                  setDraft(event.target.value)
                  setRateError(undefined)
                  setFeedback(null)
                }}
              />
            </Field>
            <Button
              type="submit"
              aria-disabled={pending}
              className="min-h-11 self-start sm:mt-6.5"
            >
              Save rate
            </Button>
          </form>
          <SettingsFeedback feedback={feedback} />
          <div className="border-t pt-4">
            <h3 className="mb-2 font-semibold">Rate coverage</h3>
            {listedCurrencies.length ? (
              <ul className="divide-y">
                {listedCurrencies.map((currency) => {
                  const active = usedCurrencies.get(currency)
                  const rate = exchangeRates[currency]
                  const isBase = currency === baseCurrency
                  return (
                    <li
                      key={currency}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">{currency}</p>
                        {active !== undefined && (
                          <p className="text-xs text-muted-foreground">
                            {active
                              ? "Active subscriptions"
                              : "Inactive subscriptions only"}
                          </p>
                        )}
                        {isBase ? (
                          <p className="text-sm text-muted-foreground">
                            Default currency needs no rate
                          </p>
                        ) : rate !== undefined ? (
                          <p className="text-sm tabular-nums [overflow-wrap:anywhere]">
                            1 {currency} = {rate} {baseCurrency}
                          </p>
                        ) : active ? (
                          <p className="text-sm text-warning">
                            {currency} rate missing
                          </p>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            No rate configured
                          </p>
                        )}
                      </div>
                      {!isBase && (
                        <div className="flex flex-wrap gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-11"
                            aria-label={`${rate === undefined ? "Add" : "Edit"} ${currency} rate`}
                            aria-disabled={pending}
                            onClick={() => {
                              if (pending) return
                              chooseSource(currency)
                              rateInput.current?.focus()
                            }}
                          >
                            {rate === undefined ? "Add" : "Edit"}
                          </Button>
                          {rate !== undefined && (
                            <Button
                              type="button"
                              variant="ghost"
                              className="min-h-11 text-destructive"
                              aria-label={`Remove ${currency} rate`}
                              aria-disabled={pending}
                              onClick={() => void removeRate(currency)}
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No manual rates configured. Add a rate when a subscription uses
                a different currency.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}

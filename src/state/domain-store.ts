import { createStore, type StoreApi } from "zustand/vanilla"
import { currencyFractionDigits } from "@/domain/currencies"
import { createDefaultSnapshot } from "@/domain/defaults"
import {
  applicationPreferencesUpdateSchema,
  currencyCodeSchema,
  type DomainSnapshot,
  exchangeRateSchema,
  persistedDomainSchema,
  type Subscription,
  subscriptionCreateSchema,
  subscriptionUpdateSchema,
} from "@/domain/schemas"
import {
  decodeDomainSnapshot,
  type GetDomainStorage,
  loadDomainSnapshot,
  type PersistenceIssue,
  type PersistenceState,
  saveDomainSnapshot,
  withDomainStorageLock,
} from "@/storage/domain-persistence"

type MutationFailure = {
  ok: false
  code: "invalid-input" | "not-found" | "id-unavailable" | "clock-unavailable"
  message: string
}
type MutationResult<Value = undefined> =
  MutationFailure | { ok: true; saved: boolean; value: Value }
type SnapshotChange<Value> =
  MutationFailure | { ok: true; data: unknown; value: Value }

export type DomainState = Readonly<{
  data: ReturnType<typeof immutableSnapshot>
  persistence: Readonly<PersistenceState>
  addSubscription: (input: unknown) => Promise<MutationResult<string>>
  updateSubscription: (id: string, input: unknown) => Promise<MutationResult>
  deleteSubscription: (id: string) => Promise<MutationResult>
  changeSubscriptionStatus: (
    id: string,
    status: unknown,
  ) => Promise<MutationResult>
  updatePreferences: (input: unknown) => Promise<MutationResult>
  setExchangeRate: (currency: unknown, rate: unknown) => Promise<MutationResult>
  removeExchangeRate: (currency: unknown) => Promise<MutationResult>
  replaceDomainData: (input: unknown) => Promise<MutationResult>
  resetDomainData: () => Promise<MutationResult>
  exportDomainData: () => DomainSnapshot
  getRecoveryRaw: () => string | null
  canRetryRecoveryWrite: () => boolean
  retryPersistence: () => Promise<boolean>
  reloadDomainData: () => Promise<boolean>
}>

export type DomainStore = Pick<
  StoreApi<DomainState>,
  "getState" | "getInitialState" | "subscribe"
>

type StoreOptions = {
  getStorage?: GetDomainStorage
  now?: () => Date
  createId?: () => string
}

const browserStorage: GetDomainStorage = () => globalThis.localStorage

function randomSubscriptionId(): string {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID()

  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("")
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-")
}

function invalidInput(
  message = "The domain input is invalid.",
): MutationFailure {
  return { ok: false, code: "invalid-input", message }
}

function subscriptionNotFound(): MutationFailure {
  return {
    ok: false,
    code: "not-found",
    message: "The subscription could not be found.",
  }
}

function clockUnavailable(): MutationFailure {
  return {
    ok: false,
    code: "clock-unavailable",
    message: "A valid timestamp could not be generated.",
  }
}

function immutableSnapshot(snapshot: DomainSnapshot) {
  return Object.freeze({
    ...snapshot,
    subscriptions: Object.freeze(
      snapshot.subscriptions.map((entry) => Object.freeze(entry)),
    ),
    categories: Object.freeze(
      snapshot.categories.map((entry) => Object.freeze(entry)),
    ),
    settings: Object.freeze({
      ...snapshot.settings,
      exchangeRates: Object.freeze(snapshot.settings.exchangeRates),
    }),
  })
}

export function createDomainStore({
  getStorage = browserStorage,
  now = () => new Date(),
  createId = randomSubscriptionId,
}: StoreOptions = {}): DomainStore {
  const initial = loadDomainSnapshot(getStorage)
  let expectedRaw = initial.raw
  let protectedIssue: PersistenceIssue | null =
    !initial.ok && initial.raw !== undefined ? initial.issue : null
  let pendingRecoveryWrite = false

  function nextId(records: readonly Subscription[]): string | null {
    try {
      const ids = new Set(records.map(({ id }) => id))
      for (let attempt = 0; attempt < 5; attempt++) {
        const id = createId().toLowerCase()
        if (!ids.has(id)) return id
      }
    } catch {
      return null
    }
    return null
  }

  function timestamp(previous?: string): string | null {
    try {
      const current = now().getTime()
      if (!Number.isFinite(current)) return null
      return new Date(
        previous ? Math.max(current, Date.parse(previous)) : current,
      ).toISOString()
    } catch {
      return null
    }
  }

  const store = createStore<DomainState>()((set, get) => {
    function publish(data: DomainSnapshot, recovery: boolean): boolean {
      const saved =
        protectedIssue && !recovery
          ? ({ ok: false, issue: protectedIssue } as const)
          : saveDomainSnapshot(getStorage, data, expectedRaw ?? null)

      const view = immutableSnapshot(data)
      if (!saved.ok) {
        pendingRecoveryWrite =
          protectedIssue !== null &&
          saved.issue !== "storage-changed" &&
          (pendingRecoveryWrite || recovery)
        set({
          data: view,
          persistence: { issue: saved.issue, hasUnsavedChanges: true },
        })
        return false
      }

      expectedRaw = saved.raw
      protectedIssue = null
      pendingRecoveryWrite = false
      set({
        data: view,
        persistence: { issue: null, hasUnsavedChanges: false },
      })
      return true
    }

    function mutate<Value>(
      build: (data: DomainState["data"]) => SnapshotChange<Value>,
      recovery = false,
    ): Promise<MutationResult<Value>> {
      return withDomainStorageLock(() => {
        const draft = build(get().data)
        if (!draft.ok) return draft

        const parsed = persistedDomainSchema.safeParse(draft.data)
        if (!parsed.success)
          return invalidInput(parsed.error.issues[0]?.message)

        return {
          ok: true,
          saved: publish(parsed.data, recovery),
          value: draft.value,
        }
      })
    }

    function updateSubscription(
      id: string,
      input: unknown,
    ): Promise<MutationResult> {
      return mutate((data) => {
        const patch = subscriptionUpdateSchema.safeParse(input)
        if (!patch.success) return invalidInput(patch.error.issues[0]?.message)

        const canonicalId = id.toLowerCase()
        const record = data.subscriptions.find(
          (entry) => entry.id === canonicalId,
        )
        if (!record) return subscriptionNotFound()
        const { amountMinor, currency } = patch.data
        if (
          currency &&
          amountMinor === undefined &&
          currencyFractionDigits[currency] !==
            currencyFractionDigits[record.currency]
        ) {
          return invalidInput(
            "Provide a new amount when the currency uses different minor-unit precision.",
          )
        }
        const updatedAt = timestamp(record.updatedAt)
        if (!updatedAt) return clockUnavailable()

        const changes = Object.fromEntries(
          Object.entries(patch.data).filter(([, value]) => value != null),
        )
        const updated = { ...record, ...changes, updatedAt }
        for (const key of [
          "paymentMethod",
          "websiteUrl",
          "notes",
          "color",
        ] as const) {
          if (patch.data[key] === null) delete updated[key]
        }
        return {
          ok: true,
          value: undefined,
          data: {
            ...data,
            subscriptions: data.subscriptions.map((entry) =>
              entry.id === canonicalId ? updated : entry,
            ),
          },
        }
      })
    }

    return {
      data: immutableSnapshot(
        initial.ok && initial.data ? initial.data : createDefaultSnapshot(),
      ),
      persistence: {
        issue: initial.ok ? null : initial.issue,
        hasUnsavedChanges: false,
      },
      addSubscription: (input) =>
        mutate((data) => {
          const parsed = subscriptionCreateSchema.safeParse(input)
          if (!parsed.success)
            return invalidInput(parsed.error.issues[0]?.message)

          const id = nextId(data.subscriptions)
          if (!id)
            return {
              ok: false,
              code: "id-unavailable",
              message: "A unique subscription ID could not be generated.",
            }
          const createdAt = timestamp()
          if (!createdAt) return clockUnavailable()
          const record: Subscription = {
            ...parsed.data,
            status: parsed.data.status ?? "active",
            id,
            createdAt,
            updatedAt: createdAt,
          }
          return {
            ok: true,
            value: id,
            data: { ...data, subscriptions: [...data.subscriptions, record] },
          }
        }),
      updateSubscription,
      deleteSubscription: (id) =>
        mutate((data) => {
          const canonicalId = id.toLowerCase()
          const subscriptions = data.subscriptions.filter(
            (record) => record.id !== canonicalId,
          )
          if (subscriptions.length === data.subscriptions.length)
            return subscriptionNotFound()
          return {
            ok: true,
            value: undefined,
            data: { ...data, subscriptions },
          }
        }),
      changeSubscriptionStatus: (id, status) => {
        if (status === undefined)
          return Promise.resolve(invalidInput("Choose a subscription status."))
        return updateSubscription(id, { status })
      },
      updatePreferences: (input) =>
        mutate((data) => {
          const patch = applicationPreferencesUpdateSchema.safeParse(input)
          if (!patch.success)
            return invalidInput(patch.error.issues[0]?.message)
          const current = data.settings
          const baseCurrency = patch.data.baseCurrency ?? current.baseCurrency
          const weekStart = patch.data.weekStart ?? current.weekStart
          const settings = {
            baseCurrency,
            exchangeRates:
              baseCurrency === current.baseCurrency
                ? current.exchangeRates
                : {},
            ...(weekStart === undefined ? {} : { weekStart }),
          }
          return { ok: true, value: undefined, data: { ...data, settings } }
        }),
      setExchangeRate: (currency, rate) =>
        mutate((data) => {
          const source = currencyCodeSchema.safeParse(currency)
          const value = exchangeRateSchema.safeParse(rate)
          if (
            !source.success ||
            !value.success ||
            source.data === data.settings.baseCurrency
          ) {
            return invalidInput(
              "Enter a positive decimal rate for a non-base currency.",
            )
          }
          const settings = {
            ...data.settings,
            exchangeRates: {
              ...data.settings.exchangeRates,
              [source.data]: value.data,
            },
          }
          return { ok: true, value: undefined, data: { ...data, settings } }
        }),
      removeExchangeRate: (currency) =>
        mutate((data) => {
          const parsed = currencyCodeSchema.safeParse(currency)
          if (!parsed.success)
            return invalidInput("Choose a supported currency.")
          const exchangeRates = { ...data.settings.exchangeRates }
          delete exchangeRates[parsed.data]
          return {
            ok: true,
            value: undefined,
            data: { ...data, settings: { ...data.settings, exchangeRates } },
          }
        }),
      replaceDomainData: (input) =>
        mutate(() => {
          if (typeof input !== "string")
            return { ok: true, value: undefined, data: input }

          const decoded = decodeDomainSnapshot(input)
          return decoded.ok
            ? { ok: true, value: undefined, data: decoded.data }
            : invalidInput(
                "The replacement JSON is invalid or uses an unsupported version.",
              )
        }, true),
      resetDomainData: () =>
        mutate(
          () => ({ ok: true, value: undefined, data: createDefaultSnapshot() }),
          true,
        ),
      exportDomainData: () => persistedDomainSchema.parse(get().data),
      getRecoveryRaw: () => (protectedIssue ? (expectedRaw ?? null) : null),
      canRetryRecoveryWrite: () => pendingRecoveryWrite,
      retryPersistence: () =>
        withDomainStorageLock(() => {
          const { data, persistence } = get()
          if (!persistence.hasUnsavedChanges) return persistence.issue === null
          const parsed = persistedDomainSchema.safeParse(data)
          if (!parsed.success) {
            set({
              persistence: { issue: "invalid-schema", hasUnsavedChanges: true },
            })
            return false
          }
          return publish(parsed.data, pendingRecoveryWrite)
        }),
      reloadDomainData: () =>
        withDomainStorageLock(() => {
          const loaded = loadDomainSnapshot(getStorage)
          if (!loaded.ok) {
            if (loaded.raw !== undefined) {
              if (loaded.raw !== expectedRaw) pendingRecoveryWrite = false
              expectedRaw = loaded.raw
              protectedIssue = loaded.issue
            }
            set(({ persistence }) => ({
              persistence: { ...persistence, issue: loaded.issue },
            }))
            return false
          }
          expectedRaw = loaded.raw
          protectedIssue = null
          pendingRecoveryWrite = false
          set({
            data: immutableSnapshot(loaded.data ?? createDefaultSnapshot()),
            persistence: { issue: null, hasUnsavedChanges: false },
          })
          return true
        }),
    }
  })
  return {
    getState: store.getState,
    getInitialState: store.getInitialState,
    subscribe: store.subscribe,
  }
}

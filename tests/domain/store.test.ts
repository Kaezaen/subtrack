import { describe, expect, it } from "vitest"
import { createDefaultSnapshot } from "@/domain/defaults"
import { createDomainStore } from "@/state/domain-store"
import {
  selectSpendingSummary,
  selectSubscriptions,
} from "@/state/domain-selectors"
import { domainStorageKey } from "@/storage/domain-persistence"
import {
  firstId,
  firstTimestamp,
  sampleInput,
  secondId,
  secondTimestamp,
  subscription,
} from "./fixtures"

function memoryStorage(initial?: string) {
  const values = new Map<string, string>()
  if (initial !== undefined) values.set(domainStorageKey, initial)
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
  }
}

function testStore(storage = memoryStorage()) {
  let nextTimestamp = firstTimestamp
  const ids = [firstId, firstId, secondId]
  const store = createDomainStore({
    getStorage: () => storage,
    now: () => new Date(nextTimestamp),
    createId: () => ids.shift() ?? secondId,
  })
  return {
    store,
    storage,
    setTime: (value: string) => {
      nextTimestamp = value
    },
  }
}

describe("subscription store", () => {
  it("starts empty, creates unique IDs, and persists the assigned timestamps", async () => {
    const { store, storage } = testStore()
    expect(selectSubscriptions(store.getState())).toEqual([])
    expect(storage.getItem(domainStorageKey)).toBeNull()

    expect(await store.getState().addSubscription(sampleInput)).toEqual({
      ok: true,
      saved: true,
      value: firstId,
    })
    expect(
      await store
        .getState()
        .addSubscription({ ...sampleInput, amountMinor: 0 }),
    ).toEqual({ ok: true, saved: true, value: secondId })
    expect(store.getState().data.subscriptions.map(({ id }) => id)).toEqual([
      firstId,
      secondId,
    ])
    expect(JSON.parse(storage.getItem(domainStorageKey) ?? "")).toEqual(
      store.getState().data,
    )
    expect(store.getState().data.subscriptions[0]).toMatchObject({
      createdAt: firstTimestamp,
      updatedAt: firstTimestamp,
    })
  })

  it("updates the billing anchor only when edited, clears optional metadata, and derives new totals", async () => {
    const { store, setTime } = testStore()
    await store.getState().addSubscription({
      ...sampleInput,
      currency: "IDR",
      amountMinor: 1200,
      notes: "Review later",
    })
    setTime(secondTimestamp)
    await store.getState().updateSubscription(firstId, {
      name: "  Updated  ",
      amountMinor: 2400,
      notes: null,
    })
    expect(store.getState().data.subscriptions[0]).toMatchObject({
      name: "Updated",
      amountMinor: 2400,
      createdAt: firstTimestamp,
      updatedAt: secondTimestamp,
      firstBillingDate: sampleInput.firstBillingDate,
    })
    expect(store.getState().data.subscriptions[0]).not.toHaveProperty("notes")
    expect(selectSpendingSummary(store.getState()).monthly.amountMinor).toBe(
      2400n,
    )
    await store.getState().changeSubscriptionStatus(firstId, "paused")
    expect(
      selectSpendingSummary(store.getState()).activeSubscriptionCount,
    ).toBe(0)
    await store.getState().changeSubscriptionStatus(firstId, "active")
    expect(store.getState().data.subscriptions[0].firstBillingDate).toBe(
      sampleInput.firstBillingDate,
    )
    await store
      .getState()
      .updateSubscription(firstId, { firstBillingDate: "2024-02-13" })
    expect(store.getState().data.subscriptions[0].firstBillingDate).toBe(
      "2024-02-13",
    )
    await store.getState().deleteSubscription(firstId)
    expect(store.getState().data.subscriptions).toEqual([])
  })

  it("leaves state and durable data alone after invalid mutations", async () => {
    const { store, storage } = testStore()
    await store.getState().addSubscription(sampleInput)
    const saved = storage.getItem(domainStorageKey)
    expect(
      await store
        .getState()
        .addSubscription({ ...sampleInput, categoryId: "unknown" }),
    ).toMatchObject({ ok: false, code: "invalid-input" })
    expect(
      await store
        .getState()
        .updateSubscription(firstId, { amountMinor: Infinity }),
    ).toMatchObject({ ok: false, code: "invalid-input" })
    expect(
      await store.getState().changeSubscriptionStatus(firstId, "archived"),
    ).toMatchObject({ ok: false, code: "invalid-input" })
    expect(await store.getState().deleteSubscription(secondId)).toMatchObject({
      ok: false,
      code: "not-found",
    })
    expect(store.getState().data.subscriptions).toHaveLength(1)
    expect(storage.getItem(domainStorageKey)).toBe(saved)
  })

  it("keeps the base-specific rates until the base actually changes", async () => {
    const { store } = testStore()
    expect(
      await store.getState().setExchangeRate("USD", "16000.25"),
    ).toMatchObject({ ok: true, saved: true })
    expect(await store.getState().setExchangeRate("USD", "0")).toMatchObject({
      ok: false,
      code: "invalid-input",
    })
    expect(await store.getState().setExchangeRate("IDR", "1")).toMatchObject({
      ok: false,
      code: "invalid-input",
    })
    await store.getState().updatePreferences({ baseCurrency: "IDR" })
    expect(store.getState().data.settings.exchangeRates.USD).toBe("16000.25")
    await store.getState().updatePreferences({ baseCurrency: "USD" })
    expect(store.getState().data.settings).toEqual({
      baseCurrency: "USD",
      exchangeRates: {},
    })
    await store.getState().setExchangeRate("IDR", "0.0000625")
    await store.getState().removeExchangeRate("IDR")
    expect(store.getState().data.settings.exchangeRates).toEqual({})
  })
})

describe("versioned domain persistence", () => {
  it("hydrates valid snapshots and exports an independent JSON-ready copy", () => {
    const snapshot = {
      ...createDefaultSnapshot(),
      subscriptions: [subscription()],
    }
    const { store, storage } = testStore(
      memoryStorage(JSON.stringify(snapshot)),
    )
    expect(store.getState().persistence).toEqual({
      issue: null,
      hasUnsavedChanges: false,
    })
    expect(store.getState().data).toEqual(snapshot)
    const exported = store.getState().exportDomainData()
    exported.subscriptions[0].name = "Independent copy"
    expect(store.getState().data.subscriptions[0].name).toBe(sampleInput.name)
    expect(JSON.stringify(store.getState().exportDomainData())).toBe(
      storage.getItem(domainStorageKey),
    )
  })

  it.each([
    ["{invalid", "malformed-json"],
    [
      JSON.stringify({
        ...createDefaultSnapshot(),
        subscriptions: [{ invalid: true }],
      }),
      "invalid-schema",
    ],
    [
      JSON.stringify({ ...createDefaultSnapshot(), schemaVersion: 2 }),
      "unsupported-version",
    ],
  ])(
    "protects stored bytes after a %s hydration failure",
    async (raw, issue) => {
      const { store, storage } = testStore(memoryStorage(raw))
      storage.setItem("subtrack:theme", "dark")
      expect(store.getState().persistence).toEqual({
        issue,
        hasUnsavedChanges: false,
      })
      expect(store.getState().getRecoveryRaw()).toBe(raw)
      expect(store.getState().data.subscriptions).toEqual([])
      expect(storage.getItem(domainStorageKey)).toBe(raw)

      expect(await store.getState().addSubscription(sampleInput)).toMatchObject(
        { ok: true, saved: false },
      )
      expect(store.getState().persistence).toEqual({
        issue,
        hasUnsavedChanges: true,
      })
      expect(storage.getItem(domainStorageKey)).toBe(raw)
      expect(await store.getState().resetDomainData()).toMatchObject({
        ok: true,
        saved: true,
      })
      expect(JSON.parse(storage.getItem(domainStorageKey) ?? "")).toEqual(
        createDefaultSnapshot(),
      )
      expect(storage.getItem("subtrack:theme")).toBe("dark")
      expect(store.getState().persistence).toEqual({
        issue: null,
        hasUnsavedChanges: false,
      })
    },
  )

  it("validates replacement before changing and uses explicit recovery for a readable stored value", async () => {
    const initial = "{invalid"
    const { store, storage } = testStore(memoryStorage(initial))
    expect(
      await store.getState().replaceDomainData({ schemaVersion: 1 }),
    ).toMatchObject({ ok: false, code: "invalid-input" })
    expect(storage.getItem(domainStorageKey)).toBe(initial)
    const replacement = {
      ...createDefaultSnapshot(),
      subscriptions: [subscription()],
    }
    expect(await store.getState().replaceDomainData(replacement)).toMatchObject(
      { ok: true, saved: true },
    )
    expect(JSON.parse(storage.getItem(domainStorageKey) ?? "")).toEqual(
      replacement,
    )
  })

  it("keeps working when storage is unavailable or reading throws", async () => {
    const missing = createDomainStore({
      getStorage: () => undefined,
      createId: () => firstId,
    })
    expect(missing.getState().persistence.issue).toBe("storage-unavailable")
    const underlying = memoryStorage(JSON.stringify(createDefaultSnapshot()))
    const blocked = testStore({
      ...underlying,
      getItem: () => {
        throw new Error("Cannot read")
      },
    }).store
    expect(blocked.getState().persistence.issue).toBe("read-failed")
    expect(await blocked.getState().addSubscription(sampleInput)).toMatchObject(
      { ok: true, saved: false },
    )
    expect(blocked.getState().persistence.hasUnsavedChanges).toBe(true)
    expect(
      JSON.parse(underlying.getItem(domainStorageKey) ?? "").subscriptions,
    ).toEqual([])
  })

  it.each([
    [new DOMException("Full", "QuotaExceededError"), "quota-exceeded"],
    [new Error("Failed"), "write-failed"],
  ])(
    "keeps changes only in memory after a failed write and can retry",
    async (error, issue) => {
      const storage = memoryStorage()
      let fail = true
      const { store } = testStore({
        ...storage,
        setItem: (key, value) => {
          if (fail) throw error
          storage.setItem(key, value)
        },
      })

      expect(await store.getState().addSubscription(sampleInput)).toMatchObject(
        { ok: true, saved: false },
      )
      expect(storage.getItem(domainStorageKey)).toBeNull()
      expect(store.getState().data.subscriptions).toHaveLength(1)
      expect(store.getState().persistence).toEqual({
        issue,
        hasUnsavedChanges: true,
      })
      fail = false
      expect(await store.getState().retryPersistence()).toBe(true)
      expect(
        JSON.parse(storage.getItem(domainStorageKey) ?? "").subscriptions[0].id,
      ).toBe(firstId)
      expect(store.getState().persistence).toEqual({
        issue: null,
        hasUnsavedChanges: false,
      })
    },
  )

  it("protects a snapshot saved by another store and allows explicit reload", async () => {
    const storage = memoryStorage()
    const first = testStore(storage).store
    const second = testStore(storage).store
    await first.getState().addSubscription({ ...sampleInput, amountMinor: 100 })
    expect(
      await second
        .getState()
        .addSubscription({ ...sampleInput, amountMinor: 200 }),
    ).toMatchObject({ ok: true, saved: false })
    expect(second.getState().persistence.issue).toBe("storage-changed")
    expect(
      JSON.parse(storage.getItem(domainStorageKey) ?? "").subscriptions[0]
        .amountMinor,
    ).toBe(100)
    expect(await second.getState().reloadDomainData()).toBe(true)
    expect(second.getState().data.subscriptions[0].amountMinor).toBe(100)
  })

  it.each([true, false])(
    "retries after a failed initial read only when recovered storage is empty (%s)",
    async (empty) => {
      const prior = JSON.stringify({
        ...createDefaultSnapshot(),
        subscriptions: [subscription({ amountMinor: 700 })],
      })
      const storage = empty ? memoryStorage() : memoryStorage(prior)
      let unavailable = true
      const { store } = testStore({
        ...storage,
        getItem: (key) => {
          if (unavailable) throw new Error("Read unavailable")
          return storage.getItem(key)
        },
      })
      expect(
        await store
          .getState()
          .addSubscription({ ...sampleInput, amountMinor: 200 }),
      ).toMatchObject({ ok: true, saved: false })

      unavailable = false
      expect(await store.getState().retryPersistence()).toBe(empty)
      expect(store.getState().data.subscriptions[0].amountMinor).toBe(200)
      if (empty) {
        expect(
          JSON.parse(storage.getItem(domainStorageKey) ?? "").subscriptions[0]
            .amountMinor,
        ).toBe(200)
      } else {
        expect(storage.getItem(domainStorageKey)).toBe(prior)
        expect(store.getState().persistence).toEqual({
          issue: "storage-changed",
          hasUnsavedChanges: true,
        })
      }
    },
  )

  it("protects the session snapshot from mutation outside its validated actions", async () => {
    const { store } = testStore()
    await store.getState().addSubscription(sampleInput)
    expect(
      Reflect.set(store.getState().data.subscriptions[0], "amountMinor", -1),
    ).toBe(false)
    expect(
      Reflect.set(store.getState().data.settings.exchangeRates, "USD", "0"),
    ).toBe(false)
    expect(store.getState().data.subscriptions[0].amountMinor).toBe(
      sampleInput.amountMinor,
    )
  })

  it("rejects stored numerals that round into an integer during JSON hydration", () => {
    const payload = JSON.stringify({
      ...createDefaultSnapshot(),
      subscriptions: [subscription({ amountMinor: 41 })],
    })
    for (const value of ["9007199254740990.9", "1e-400"]) {
      const raw = payload.replace('"amountMinor":41', '"amountMinor":' + value)
      const { store, storage } = testStore(memoryStorage(raw))
      expect(store.getState().persistence.issue).toBe("invalid-schema")
      expect(storage.getItem(domainStorageKey)).toBe(raw)
    }
    const exact = payload.replace('"amountMinor":41', '"amountMinor":4.1e1')
    expect(
      testStore(memoryStorage(exact)).store.getState().data.subscriptions[0]
        .amountMinor,
    ).toBe(41)
  })

  it("requires an explicit amount when a currency edit changes minor-unit precision", async () => {
    const { store } = testStore()
    await store.getState().addSubscription(sampleInput)
    expect(
      await store.getState().updateSubscription(firstId, { currency: "JPY" }),
    ).toMatchObject({ ok: false, code: "invalid-input" })
    expect(store.getState().data.subscriptions[0].currency).toBe("USD")
    expect(
      await store
        .getState()
        .updateSubscription(firstId, { currency: "JPY", amountMinor: 1500 }),
    ).toMatchObject({ ok: true, saved: true })
    expect(store.getState().data.subscriptions[0]).toMatchObject({
      currency: "JPY",
      amountMinor: 1500,
    })
  })

  it("uses the same exact JSON validation when replacing data from text", async () => {
    const { store, storage } = testStore()
    const snapshot = {
      ...createDefaultSnapshot(),
      subscriptions: [
        subscription({
          amountMinor: 41,
          notes: 'A note containing "amountMinor": 1.7',
        }),
      ],
    }
    const raw = JSON.stringify(snapshot)
    const fraudulentAmount = raw.replace(
      '"amountMinor":41',
      '"\\u0061mountMinor":9007199254740990.9',
    )
    expect(
      await store.getState().replaceDomainData(fraudulentAmount),
    ).toMatchObject({ ok: false, code: "invalid-input" })
    expect(storage.getItem(domainStorageKey)).toBeNull()
    expect(await store.getState().replaceDomainData(raw)).toMatchObject({
      ok: true,
      saved: true,
    })
    expect(store.getState().data.subscriptions[0].notes).toBe(
      snapshot.subscriptions[0].notes,
    )
  })
})

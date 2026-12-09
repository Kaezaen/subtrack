import { describe, expect, it } from "vitest"
import { createDefaultSnapshot } from "@/domain/defaults"
import { defaultWeekStart } from "@/domain/schemas"
import { createDomainStore } from "@/state/domain-store"
import {
  decodeDomainSnapshot,
  domainStorageKey,
} from "@/storage/domain-persistence"
import { subscription } from "./fixtures"

function persistedStore() {
  const initial = {
    ...createDefaultSnapshot(),
    subscriptions: [subscription()],
  }
  const values = new Map([[domainStorageKey, JSON.stringify(initial)]])
  const getStorage = () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
  })
  return {
    initial,
    store: createDomainStore({ getStorage }),
    getStorage,
    values,
  }
}

describe("calendar settings in versioned data", () => {
  it("loads older settings as Sunday and persists a Monday start independently of currency", async () => {
    const { store, getStorage, initial } = persistedStore()
    expect(store.getState().data.settings.weekStart ?? defaultWeekStart).toBe(
      "sunday",
    )
    expect(
      await store.getState().updatePreferences({ weekStart: "monday" }),
    ).toMatchObject({ ok: true, saved: true })
    const reloaded = createDomainStore({ getStorage }).getState().data
    expect(reloaded.settings).toEqual({
      ...initial.settings,
      weekStart: "monday",
    })
    expect(reloaded.subscriptions).toEqual(initial.subscriptions)
  })

  it("preserves the calendar preference and original prices when changing the base and clearing its rates", async () => {
    const { store, initial } = persistedStore()
    await store.getState().updatePreferences({ weekStart: "monday" })
    await store.getState().setExchangeRate("USD", "16000.25")
    expect(
      await store.getState().updatePreferences({ baseCurrency: "JPY" }),
    ).toMatchObject({ ok: true, saved: true })
    expect(store.getState().data.settings).toEqual({
      baseCurrency: "JPY",
      exchangeRates: {},
      weekStart: "monday",
    })
    expect(store.getState().data.subscriptions).toEqual(initial.subscriptions)
  })

  it("validates preference changes, carries the preference through an exact JSON round-trip, and resets to the default", async () => {
    const { store, values } = persistedStore()
    const old = values.get(domainStorageKey)
    expect(
      await store.getState().updatePreferences({ weekStart: "tuesday" }),
    ).toMatchObject({ ok: false })
    expect(await store.getState().updatePreferences({})).toMatchObject({
      ok: false,
    })
    expect(values.get(domainStorageKey)).toBe(old)
    values.set("subtrack:theme", "dark")
    values.set("subtrack:sidebar-collapsed", "true")
    values.set("external", "untouched")
    await store.getState().updatePreferences({ weekStart: "monday" })
    const backup = store.getState().exportDomainData()
    expect(decodeDomainSnapshot(JSON.stringify(backup))).toEqual({
      ok: true,
      data: backup,
    })
    expect(await store.getState().resetDomainData()).toMatchObject({
      ok: true,
      saved: true,
    })
    expect(store.getState().data.settings.weekStart ?? defaultWeekStart).toBe(
      "sunday",
    )
    expect(values.get("subtrack:theme")).toBe("dark")
    expect(values.get("subtrack:sidebar-collapsed")).toBe("true")
    expect(values.get("external")).toBe("untouched")
    expect(
      await store.getState().replaceDomainData(JSON.stringify(backup)),
    ).toMatchObject({ ok: true, saved: true })
    expect(store.getState().data.settings.weekStart).toBe("monday")
  })
})

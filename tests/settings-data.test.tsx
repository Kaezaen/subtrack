import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createDefaultSnapshot } from "@/domain/defaults"
import { DataManagement, DataReset } from "@/features/settings/data-management"
import { createDomainStore } from "@/state/domain-store"
import { domainStorageKey } from "@/storage/domain-persistence"
import { secondId, subscription } from "./domain/fixtures"

const defaults = createDefaultSnapshot()
const existing = {
  ...defaults,
  subscriptions: [subscription({ name: "Existing subscription" })],
}
const replacement = {
  ...defaults,
  subscriptions: [
    subscription({ name: "Imported subscription" }),
    subscription({ id: secondId, status: "paused" }),
  ],
  settings: {
    ...defaults.settings,
    baseCurrency: "USD",
    exchangeRates: { IDR: "0.0000625" },
  },
} as const

function createStorage(raw = JSON.stringify(existing)) {
  const values = new Map([[domainStorageKey, raw]])
  let writeError: string | undefined
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (writeError) throw new DOMException("Test storage error", writeError)
      values.set(key, value)
    },
  }
  const store = createDomainStore({ getStorage: () => storage })
  return {
    store,
    storage,
    failWrites: (error?: string) => {
      writeError = error
    },
  }
}

function chooseBackup(file: File) {
  fireEvent.change(screen.getByLabelText("Choose backup"), {
    target: { files: [file] },
  })
}

function backupFile(raw: string) {
  return new File([raw], "test-backup.json", { type: "application/json" })
}

function openImport(raw = JSON.stringify(replacement)) {
  chooseBackup(backupFile(raw))
  return screen.findByRole("alertdialog", { name: "Restore backup?" })
}

function readBlob(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsText(blob)
  })
}

function captureDownloads() {
  const downloads: { blob: Blob; filename: string }[] = []
  const createObjectURL = vi.fn<(blob: Blob) => string>(
    () => "blob:subtrack-test",
  )
  const revokeObjectURL = vi.fn()
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = createObjectURL
      static revokeObjectURL = revokeObjectURL
    },
  )
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push({
      blob: createObjectURL.mock.lastCall![0],
      filename: this.download,
    })
  })
  return { downloads, revokeObjectURL }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("Settings backup and restore", () => {
  it("keeps a backup ready when its section closes during validation", async () => {
    const { store } = createStorage()
    render(
      <details open>
        <summary>Data management</summary>
        <DataManagement store={store} />
      </details>,
    )
    const disclosure = screen.getByText("Data management", {
      selector: "summary",
    })
    chooseBackup(backupFile(JSON.stringify(replacement)))
    fireEvent.click(disclosure)

    expect(await screen.findByText(/Backup validated/)).not.toBeVisible()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    fireEvent.click(disclosure)
    fireEvent.click(screen.getByRole("button", { name: "Review backup" }))
    const dialog = await screen.findByRole("alertdialog", {
      name: "Restore backup?",
    })
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))
    await waitFor(() =>
      expect(screen.getByLabelText("Choose backup")).toHaveFocus(),
    )
    expect(screen.queryByText(/Backup validated/)).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Review backup" }),
    ).not.toBeInTheDocument()
    expect(store.getState().exportDomainData()).toEqual(existing)
  })

  it("keeps a validated backup ready without opening a second confirmation over reset", async () => {
    const { store } = createStorage()
    render(
      <>
        <DataManagement store={store} />
        <DataReset store={store} />
      </>,
    )
    chooseBackup(backupFile(JSON.stringify(replacement)))
    fireEvent.click(screen.getByRole("button", { name: "Reset device data" }))
    const reset = screen.getByRole("alertdialog", {
      name: "Reset domain data?",
    })
    expect(await screen.findByText(/Backup validated/)).toBeInTheDocument()
    expect(screen.getAllByRole("alertdialog")).toHaveLength(1)
    fireEvent.click(within(reset).getByRole("button", { name: "Cancel" }))
    fireEvent.click(screen.getByRole("button", { name: "Review backup" }))
    expect(
      await screen.findByRole("alertdialog", { name: "Restore backup?" }),
    ).toBeVisible()
    expect(store.getState().exportDomainData()).toEqual(existing)
  })

  it("downloads a versioned local backup that can be restored", async () => {
    const { downloads, revokeObjectURL } = captureDownloads()
    const { store, storage } = createStorage()
    storage.setItem("subtrack:theme", "dark")
    storage.setItem("another-app", "private")
    render(<DataManagement store={store} />)

    fireEvent.click(screen.getByRole("button", { name: "Export backup" }))
    expect(downloads).toHaveLength(1)
    const { filename, blob } = downloads[0]
    expect(filename).toMatch(/^subtrack-backup-\d{4}-\d{2}-\d{2}\.json$/)
    expect(blob.type).toMatch(/^application\/json/)
    const raw = await readBlob(blob)
    expect(JSON.parse(raw)).toEqual(existing)

    const dialog = await openImport(raw)
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Replace data" }),
    )
    expect(
      await screen.findByText("Backup restored and saved in this browser."),
    ).toBeVisible()
    expect(JSON.parse(storage.getItem(domainStorageKey)!)).toEqual(existing)
    expect(storage.getItem("subtrack:theme")).toBe("dark")
    await waitFor(() =>
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:subtrack-test"),
    )
  })

  it("previews the full dataset without changing the current data and allows cancellation", async () => {
    const { store, storage } = createStorage()
    render(<DataManagement store={store} />)
    const dialog = await openImport()
    expect(within(dialog).getByText("Schema version")).toBeVisible()
    expect(within(dialog).getByText("Active subscriptions")).toBeVisible()
    expect(within(dialog).getByText("Exchange rates")).toBeVisible()
    expect(within(dialog).getByText("USD")).toBeVisible()
    expect(
      within(dialog).getByRole("button", { name: "Export current data" }),
    ).toBeEnabled()
    expect(store.getState().exportDomainData()).toEqual(existing)

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    expect(store.getState().exportDomainData()).toEqual(existing)
    expect(storage.getItem(domainStorageKey)).toBe(JSON.stringify(existing))
  })

  it.each([
    ["populated", replacement],
    ["empty", defaults],
  ])(
    "replaces the existing data with a confirmed %s backup",
    async (_, snapshot) => {
      const { store, storage } = createStorage()
      render(<DataManagement store={store} />)
      const dialog = await openImport(JSON.stringify(snapshot))
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Replace data" }),
      )

      expect(
        await screen.findByText("Backup restored and saved in this browser."),
      ).toBeVisible()
      expect(store.getState().exportDomainData()).toEqual(snapshot)
      expect(JSON.parse(storage.getItem(domainStorageKey)!)).toEqual(snapshot)
    },
  )

  it.each([
    ["malformed JSON", "{broken", /not valid JSON/i],
    [
      "unsupported version",
      JSON.stringify({ ...defaults, schemaVersion: 500 }),
      /unsupported backup version/i,
    ],
    ["invalid top-level shape", "[]", /does not match/i],
    [
      "duplicate IDs",
      JSON.stringify({
        ...defaults,
        subscriptions: [subscription(), subscription()],
      }),
      /does not match/i,
    ],
    [
      "invalid category references",
      JSON.stringify({
        ...defaults,
        subscriptions: [subscription({ categoryId: "missing" })],
      }),
      /does not match/i,
    ],
    [
      "unsafe website URLs",
      JSON.stringify({
        ...defaults,
        subscriptions: [subscription({ websiteUrl: "ftp://example.com" })],
      }),
      /does not match/i,
    ],
    [
      "invalid monetary values",
      JSON.stringify({
        ...defaults,
        subscriptions: [subscription({ amountMinor: -1 })],
      }),
      /does not match/i,
    ],
    [
      "unsafe integer amounts",
      JSON.stringify({
        ...defaults,
        subscriptions: [
          subscription({ amountMinor: Number.MAX_SAFE_INTEGER + 1 }),
        ],
      }),
      /does not match/i,
    ],
    [
      "fractional JSON numerals rounded to integers",
      JSON.stringify({
        ...defaults,
        subscriptions: [subscription({ amountMinor: 15 })],
      }).replace('"amountMinor":15', '"amountMinor":15.0000000000000000001'),
      /does not match/i,
    ],
    [
      "invalid billing dates",
      JSON.stringify({
        ...defaults,
        subscriptions: [subscription({ firstBillingDate: "2025-02-29" })],
      }),
      /does not match/i,
    ],
    [
      "invalid exchange rates",
      JSON.stringify({
        ...defaults,
        settings: { ...defaults.settings, exchangeRates: { USD: "0" } },
      }),
      /does not match/i,
    ],
    [
      "unexpected keys",
      JSON.stringify(defaults).replace(
        '"schemaVersion":1',
        '"schemaVersion":1,"__proto__":{"unexpected":true}',
      ),
      /does not match/i,
    ],
  ])("rejects %s without replacing current data", async (_, raw, message) => {
    const { store, storage } = createStorage()
    render(<DataManagement store={store} />)
    chooseBackup(backupFile(raw))

    expect(await screen.findByRole("alert")).toHaveTextContent(message)
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    expect(store.getState().exportDomainData()).toEqual(existing)
    expect(storage.getItem(domainStorageKey)).toBe(JSON.stringify(existing))
  })

  it("checks the 40 MiB limit before reading the file", async () => {
    const { store } = createStorage()
    const read = vi.spyOn(FileReader.prototype, "readAsArrayBuffer")
    render(<DataManagement store={store} />)
    const file = new File([], "big.json")
    Object.defineProperty(file, "size", { value: 40 * 1024 * 1024 + 1 })
    chooseBackup(file)

    expect(await screen.findByRole("alert")).toHaveTextContent(/40 MiB/)
    expect(read).not.toHaveBeenCalled()
    expect(store.getState().exportDomainData()).toEqual(existing)
  })

  it("checks JSON content independently of the filename and MIME type", async () => {
    const { store } = createStorage()
    render(<DataManagement store={store} />)
    chooseBackup(
      new File([JSON.stringify(defaults)], "backup.txt", {
        type: "text/plain",
      }),
    )
    expect(
      await screen.findByRole("alertdialog", { name: "Restore backup?" }),
    ).toBeVisible()
  })

  it("reports a session-only restoration when a durable write fails", async () => {
    const { store, storage, failWrites } = createStorage()
    failWrites("QuotaExceededError")
    render(<DataManagement store={store} />)
    const dialog = await openImport()
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Replace data" }),
    )

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /restored in this tab only/i,
    )
    expect(screen.getByText(/browser storage is full/i)).toBeVisible()
    expect(store.getState().exportDomainData()).toEqual(replacement)
    expect(storage.getItem(domainStorageKey)).toBe(JSON.stringify(existing))

    failWrites()
    fireEvent.click(screen.getByRole("button", { name: "Retry saving" }))
    expect(
      await screen.findByText("This tab’s data is now saved."),
    ).toBeVisible()
    expect(JSON.parse(storage.getItem(domainStorageKey)!)).toEqual(replacement)
  })

  it("exports readable raw data and can retry an explicitly authorized restore after a quota failure", async () => {
    const initial = "{damaged"
    const { store, storage, failWrites } = createStorage(initial)
    const { downloads } = captureDownloads()
    render(<DataManagement store={store} />)
    fireEvent.click(screen.getByRole("button", { name: "Download raw data" }))
    expect(await readBlob(downloads[0].blob)).toBe(initial)
    expect(downloads[0].filename).toMatch(/\.txt$/)
    failWrites("QuotaExceededError")
    const dialog = await openImport()
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Replace data" }),
    )
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /restored in this tab only/i,
    )
    await waitFor(() =>
      expect(screen.getByLabelText("Choose backup")).toHaveFocus(),
    )
    expect(storage.getItem(domainStorageKey)).toBe(initial)
    await act(async () => {
      await store.getState().updatePreferences({ weekStart: "monday" })
      expect(await store.getState().reloadDomainData()).toBe(false)
    })
    expect(storage.getItem(domainStorageKey)).toBe(initial)
    failWrites()
    const retry = screen.getByRole("button", { name: "Retry saving" })
    retry.focus()
    fireEvent.click(retry)
    expect(
      await screen.findByText("This tab’s data is now saved."),
    ).toBeVisible()
    expect(JSON.parse(storage.getItem(domainStorageKey)!)).toEqual({
      ...replacement,
      settings: { ...replacement.settings, weekStart: "monday" },
    })
    expect(
      screen.queryByRole("button", { name: "Download raw data" }),
    ).not.toBeInTheDocument()
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Export backup" }),
      ).toHaveFocus(),
    )
  })

  it("moves focus to backup export after loading repaired storage directly", async () => {
    const { store, storage } = createStorage("{invalid")
    render(<DataManagement store={store} />)
    storage.setItem(domainStorageKey, JSON.stringify(existing))

    const reload = screen.getByRole("button", { name: "Reload saved data" })
    reload.focus()
    fireEvent.click(reload)

    expect(await screen.findByText("Saved data loaded.")).toBeVisible()
    expect(store.getState().data).toEqual(existing)
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Export backup" }),
      ).toHaveFocus(),
    )
  })

  it("requires exact confirmation, preserves unrelated storage, and distinguishes unsaved reset", async () => {
    const { store, storage, failWrites } = createStorage()
    storage.setItem("subtrack:theme", "dark")
    storage.setItem("subtrack:sidebar-collapsed", "true")
    storage.setItem("another-app", "untouched")
    render(<DataReset store={store} />)
    const trigger = screen.getByRole("button", { name: "Reset device data" })
    fireEvent.click(trigger)
    let dialog = screen.getByRole("alertdialog", { name: "Reset domain data?" })
    const confirm = () =>
      within(dialog).getByRole("button", { name: "Reset domain data" })
    expect(confirm()).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText("Type RESET to confirm"), {
      target: { value: "reset" },
    })
    expect(confirm()).toBeDisabled()
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(store.getState().exportDomainData()).toEqual(existing)

    failWrites("QuotaExceededError")
    fireEvent.click(trigger)
    dialog = screen.getByRole("alertdialog", { name: "Reset domain data?" })
    fireEvent.change(within(dialog).getByLabelText("Type RESET to confirm"), {
      target: { value: "RESET" },
    })
    fireEvent.click(confirm())
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /reset in this tab only/i,
    )
    expect(store.getState().exportDomainData()).toEqual(defaults)
    expect(JSON.parse(storage.getItem(domainStorageKey)!)).toEqual(existing)
    expect(storage.getItem("subtrack:theme")).toBe("dark")
    expect(storage.getItem("subtrack:sidebar-collapsed")).toBe("true")
    expect(storage.getItem("another-app")).toBe("untouched")
  })
})

import {
  type DomainSnapshot,
  persistedDomainSchema,
  schemaVersion,
} from "@/domain/schemas"

export const domainStorageKey = "subtrack:data"

export type DomainStorage = Pick<Storage, "getItem" | "setItem">
export type GetDomainStorage = () => DomainStorage | undefined

export type PersistenceIssue =
  | "storage-unavailable"
  | "read-failed"
  | "malformed-json"
  | "invalid-schema"
  | "unsupported-version"
  | "storage-changed"
  | "write-failed"
  | "quota-exceeded"

export type PersistenceState = {
  issue: PersistenceIssue | null
  hasUnsavedChanges: boolean
}

type StorageFailure = { ok: false; issue: PersistenceIssue }
type ReadResult =
  StorageFailure | { ok: true; storage: DomainStorage; raw: string | null }
type LoadResult =
  | (StorageFailure & { raw?: string })
  | { ok: true; data: DomainSnapshot | null; raw: string | null }

function errorName(error: unknown) {
  if (typeof error === "object" && error !== null && "name" in error)
    return error.name
  return undefined
}

function readStorage(getStorage: GetDomainStorage): ReadResult {
  try {
    const storage = getStorage()
    if (!storage) return { ok: false, issue: "storage-unavailable" }

    return { ok: true, storage, raw: storage.getItem(domainStorageKey) }
  } catch (error) {
    return {
      ok: false,
      issue:
        errorName(error) === "SecurityError"
          ? "storage-unavailable"
          : "read-failed",
    }
  }
}

function hasFractionalMinorUnits(raw: string) {
  // Match JSON property/number pairs and skip string values as complete tokens.
  const pairs = raw.matchAll(
    /("(?:[^"\\]|\\.)*")\s*:\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|"(?:[^"\\]|\\.)*"/g,
  )
  for (const [, key, number] of pairs) {
    if (!key || !number) continue
    if (
      key !== '"amountMinor"' &&
      (!key.includes("\\") || JSON.parse(key) !== "amountMinor")
    )
      continue

    const [mantissa, exponent = "0"] = number.toLowerCase().split("e")
    const [, fraction = ""] = mantissa.split(".")
    const scale = fraction.length - Number(exponent)
    // Check the original numeral because JSON.parse can round fractional values to integers.
    if (scale > 0 && /[1-9]/.test(mantissa.replace(/[.-]/g, "").slice(-scale)))
      return true
  }
  return false
}

function hasReservedObjectKeys(value: unknown): boolean {
  const remaining = [value]
  while (remaining.length) {
    const current = remaining.pop()
    if (!current || typeof current !== "object") continue
    for (const [key, child] of Object.entries(current)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype")
        return true
      if (child && typeof child === "object") remaining.push(child)
    }
  }
  return false
}

export function decodeDomainSnapshot(
  raw: string,
): StorageFailure | { ok: true; data: DomainSnapshot } {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return { ok: false, issue: "malformed-json" }
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "schemaVersion" in value &&
    typeof value.schemaVersion === "number" &&
    Number.isInteger(value.schemaVersion) &&
    value.schemaVersion !== schemaVersion
  ) {
    return { ok: false, issue: "unsupported-version" }
  }

  const parsed = persistedDomainSchema.safeParse(value)
  return parsed.success &&
    !hasReservedObjectKeys(value) &&
    !hasFractionalMinorUnits(raw)
    ? { ok: true, data: parsed.data }
    : { ok: false, issue: "invalid-schema" }
}

export function loadDomainSnapshot(getStorage: GetDomainStorage): LoadResult {
  const read = readStorage(getStorage)
  if (!read.ok) return read
  const { raw } = read
  if (raw === null) return { ok: true, data: null, raw }

  return { ...decodeDomainSnapshot(raw), raw }
}

export function saveDomainSnapshot(
  getStorage: GetDomainStorage,
  snapshot: DomainSnapshot,
  expectedRaw: string | null,
): StorageFailure | { ok: true; raw: string } {
  const read = readStorage(getStorage)
  if (!read.ok) return read
  if (read.raw !== expectedRaw) {
    return { ok: false, issue: "storage-changed" }
  }

  try {
    const raw = JSON.stringify(snapshot)
    read.storage.setItem(domainStorageKey, raw)
    return { ok: true, raw }
  } catch (error) {
    return {
      ok: false,
      issue:
        errorName(error) === "QuotaExceededError"
          ? "quota-exceeded"
          : "write-failed",
    }
  }
}

export async function withDomainStorageLock<Value>(
  operation: () => Value,
): Promise<Value> {
  const locks = globalThis.navigator?.locks
  if (!locks) return operation()

  let started = false
  try {
    return await locks.request(domainStorageKey, () => {
      started = true
      return operation()
    })
  } catch (error) {
    if (started) throw error
    // Restricted browser contexts may decline Web Locks but still permit LocalStorage.
    return operation()
  }
}

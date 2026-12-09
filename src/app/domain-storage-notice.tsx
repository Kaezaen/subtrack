import { TriangleAlert } from "lucide-react"
import { useStore } from "zustand"
import { domainStore } from "@/state/browser-domain-store"
import type { DomainStore } from "@/state/domain-store"
import type { PersistenceIssue } from "@/storage/domain-persistence"

const messages: Record<PersistenceIssue, string> = {
  "storage-unavailable":
    "Subtrack cannot access local data storage in this browser.",
  "read-failed":
    "Subtrack could not read the saved data. The original data is preserved.",
  "malformed-json":
    "Subtrack could not read the saved data format. The original data is preserved.",
  "invalid-schema":
    "Subtrack could not open the saved data. The original data is preserved.",
  "unsupported-version":
    "The saved data uses an unsupported version. The original data is preserved.",
  "storage-changed":
    "Saved data changed elsewhere. This tab has not overwritten it.",
  "write-failed": "Subtrack could not save to local storage.",
  "quota-exceeded":
    "Local storage is full. Subtrack could not save your changes.",
}

export function DomainStorageNotice({
  store = domainStore,
}: {
  store?: DomainStore
}) {
  const { issue, hasUnsavedChanges } = useStore(
    store,
    (state) => state.persistence,
  )
  if (!issue) return null

  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-lg border bg-card p-(--panel-spacing) text-small text-card-foreground"
    >
      <TriangleAlert
        aria-hidden="true"
        size={18}
        className="mt-0.5 shrink-0 text-warning"
      />
      <div>
        <p className="font-semibold">Local data needs attention</p>
        <p className="mt-1 text-muted-foreground">{messages[issue]}</p>
        {hasUnsavedChanges ? (
          <p className="mt-1 text-muted-foreground">
            Changes in this session have not been saved. Keep this tab open and
            copy any changes you need to keep before reloading.
          </p>
        ) : null}
      </div>
    </div>
  )
}

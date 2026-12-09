import { Download } from "lucide-react"
import { type ChangeEvent, useEffect, useId, useRef, useState } from "react"
import { useStore } from "zustand"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import type { DomainSnapshot } from "@/domain/schemas"
import { ConfirmationDialog } from "@/features/subscriptions/confirmation-dialog"
import {
  Field,
  fieldControl,
} from "@/features/subscriptions/subscription-controls"
import { localDateToday } from "@/features/subscriptions/subscription-model"
import type { DomainStore } from "@/state/domain-store"
import {
  decodeDomainSnapshot,
  type PersistenceIssue,
} from "@/storage/domain-persistence"
import { SettingsSectionHeading, settingsSections } from "./settings-sections"

// At the schema limit, 2,000 records can exceed 5 MiB after Unicode and JSON escaping.
const maximumBackupMiB = 40
const maximumBackupBytes = maximumBackupMiB * 1024 * 1024
type Feedback = { message: string; error?: boolean }

const issueGuidance: Record<PersistenceIssue, string> = {
  "storage-unavailable":
    "Browser storage is unavailable. Check site storage permissions and export a backup of changes made in this tab.",
  "read-failed":
    "Saved data could not be read. Check browser storage access before trying to reload it.",
  "malformed-json":
    "The saved file contains invalid JSON. Download its original contents or choose a valid backup to restore.",
  "invalid-schema":
    "Saved data does not match the supported format. Download the original contents or restore a valid backup.",
  "unsupported-version":
    "Saved data uses an unsupported backup version. Download its original contents for use with a compatible version.",
  "storage-changed":
    "Saved data changed elsewhere. Export this tab’s data before reloading the saved copy.",
  "write-failed":
    "Browser storage could not save your changes. Export your data before leaving this tab.",
  "quota-exceeded":
    "Browser storage is full. Export this tab’s data, then free space and retry saving.",
}

function downloadLocal(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 100)
  }
}

function exportBackup(store: DomainStore): Feedback {
  try {
    const snapshot = store.getState().exportDomainData()
    downloadLocal(
      JSON.stringify(snapshot, null, 2) + "\n",
      "subtrack-backup-" + localDateToday() + ".json",
      "application/json",
    )
    return { message: "Backup download started." }
  } catch {
    return {
      message:
        "The backup could not be downloaded. Check downloads in this browser and try again.",
      error: true,
    }
  }
}

function DataFeedback({ feedback }: { feedback: Feedback | null }) {
  return feedback ? (
    <p
      role={feedback.error ? "alert" : "status"}
      className={
        feedback.error
          ? "text-small text-destructive"
          : "text-small text-muted-foreground"
      }
    >
      {feedback.message}
    </p>
  ) : null
}

function RestorePreview({ snapshot }: { snapshot: DomainSnapshot }) {
  const fields = [
    ["Schema version", snapshot.schemaVersion],
    ["Subscriptions", snapshot.subscriptions.length],
    [
      "Active subscriptions",
      snapshot.subscriptions.filter(({ status }) => status === "active").length,
    ],
    ["Categories", snapshot.categories.length],
    ["Default currency", snapshot.settings.baseCurrency],
    ["Exchange rates", Object.keys(snapshot.settings.exchangeRates).length],
  ] as const
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border p-3 text-small">
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

type DataDialog =
  { kind: "restore"; snapshot: DomainSnapshot } | { kind: "reload" }

export function DataManagement({ store }: { store: DomainStore }) {
  const { issue, hasUnsavedChanges } = useStore(
    store,
    (state) => state.persistence,
  )
  const raw = issue ? store.getState().getRecoveryRaw() : null
  const canRetry =
    hasUnsavedChanges &&
    issue !== "storage-changed" &&
    (raw === null || store.getState().canRetryRecoveryWrite())
  const [dialog, setDialog] = useState<DataDialog | null>(null)
  const [readyBackup, setReadyBackup] = useState<DomainSnapshot | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [dialogFeedback, setDialogFeedback] = useState<Feedback | null>(null)
  const [reading, setReading] = useState(false)
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const readerRef = useRef<FileReader | null>(null)
  const exportButton = useRef<HTMLButtonElement>(null)
  const dialogTrigger = useRef<HTMLElement | null>(null)
  const fileId = useId()

  useEffect(
    () => () => {
      const reader = readerRef.current
      readerRef.current = null
      reader?.abort()
    },
    [],
  )

  function chooseBackup(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ""
    if (!file || busy.current || dialog) return
    const priorReader = readerRef.current
    readerRef.current = null
    priorReader?.abort()
    setFeedback(null)
    setDialogFeedback(null)
    setReadyBackup(null)
    if (file.size > maximumBackupBytes) {
      setReading(false)
      setFeedback({
        message: "Choose a backup no larger than " + maximumBackupMiB + " MiB.",
        error: true,
      })
      return
    }
    const reader = new FileReader()
    readerRef.current = reader
    setReading(true)
    reader.onload = () => {
      if (readerRef.current !== reader) return
      readerRef.current = null
      setReading(false)
      try {
        const bytes = reader.result
        if (!(bytes instanceof ArrayBuffer))
          throw new Error("Backup read failed")
        const decoded = decodeDomainSnapshot(
          new TextDecoder("utf-8", { fatal: true }).decode(bytes),
        )
        if (decoded.ok) {
          if (
            document.querySelector('[role="alertdialog"][data-state="open"]')
          ) {
            setReadyBackup(decoded.data)
            setFeedback({
              message:
                "Backup validated. Review it after closing the current dialog.",
            })
          } else {
            dialogTrigger.current = input
            setDialog({ kind: "restore", snapshot: decoded.data })
          }
        } else {
          const message =
            decoded.issue === "malformed-json"
              ? "This file is not valid JSON."
              : decoded.issue === "unsupported-version"
                ? "This file uses an unsupported backup version."
                : "This file does not match the supported Subtrack backup format."
          setFeedback({ message, error: true })
        }
      } catch {
        setFeedback({
          message: "The backup must contain readable UTF-8 JSON.",
          error: true,
        })
      }
    }
    function reportReadError() {
      if (readerRef.current !== reader) return
      readerRef.current = null
      setReading(false)
      setFeedback({
        message: "The backup could not be read. Choose the file again.",
        error: true,
      })
    }
    reader.onerror = reportReadError
    try {
      reader.readAsArrayBuffer(file)
    } catch {
      reportReadError()
    }
  }

  async function run(action: "restore" | "reload" | "retry") {
    if (busy.current) return
    const recoveryTrigger = dialog ? null : document.activeElement
    let recoverySucceeded = false
    busy.current = true
    setPending(true)
    setFeedback(null)
    try {
      const state = store.getState()
      if (action === "restore" && dialog?.kind === "restore") {
        const result = await state.replaceDomainData(dialog.snapshot)
        if (!result.ok) {
          setDialogFeedback({ message: result.message, error: true })
          return
        }
        setFeedback(
          result.saved
            ? { message: "Backup restored and saved in this browser." }
            : {
                message:
                  "Backup restored in this tab only. The previous saved copy was preserved.",
                error: true,
              },
        )
      } else if (action === "reload") {
        const loaded = await state.reloadDomainData()
        recoverySucceeded = loaded
        setFeedback(
          loaded
            ? { message: "Saved data loaded." }
            : {
                message:
                  "Saved data could not be loaded. This tab’s data was preserved.",
                error: true,
              },
        )
      } else if (action === "retry") {
        const saved = await state.retryPersistence()
        recoverySucceeded = saved
        setFeedback(
          saved
            ? { message: "This tab’s data is now saved." }
            : {
                message:
                  "This tab’s data is still unsaved. See the storage guidance below.",
                error: true,
              },
        )
      }
      setDialog(null)
    } catch {
      setFeedback({
        message:
          "The operation could not finish. Check browser storage and try again.",
        error: true,
      })
      setDialog(null)
    } finally {
      busy.current = false
      setPending(false)
      if (recoverySucceeded && recoveryTrigger) {
        requestAnimationFrame(() => {
          if (
            !recoveryTrigger.isConnected &&
            document.activeElement === document.body
          ) {
            exportButton.current?.focus()
          }
        })
      }
    }
  }

  return (
    <Card className="[--card-spacing:var(--panel-spacing)]">
      <CardHeader>
        <SettingsSectionHeading id={settingsSections.dataManagement.id}>
          Data management
        </SettingsSectionHeading>
        <CardDescription>
          Back up or restore subscriptions, categories, and billing preferences.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Button
            ref={exportButton}
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setFeedback(exportBackup(store))}
          >
            <Download aria-hidden="true" data-icon="inline-start" />
            Export backup
          </Button>
        </div>
        <Field
          id={fileId}
          label="Choose backup"
          hint={
            "Choose a JSON backup up to " +
            maximumBackupMiB +
            " MiB. Review it before replacing data."
          }
        >
          <input
            id={fileId}
            type="file"
            accept=".json,application/json"
            className={
              fieldControl +
              " max-w-sm cursor-pointer file:mr-2 file:font-medium"
            }
            onChange={chooseBackup}
            disabled={pending}
            aria-describedby={fileId + "-hint"}
          />
        </Field>
        {reading && (
          <p role="status" className="text-small text-muted-foreground">
            Reading backup…
          </p>
        )}
        {readyBackup && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 justify-self-start"
            onClick={() => {
              dialogTrigger.current = document.getElementById(fileId)
              setDialogFeedback(null)
              setDialog({ kind: "restore", snapshot: readyBackup })
              setReadyBackup(null)
            }}
          >
            Review backup
          </Button>
        )}
        <DataFeedback feedback={feedback} />
        {issue && (
          <div className="grid gap-2 border-t pt-4">
            <h3 className="font-semibold">Storage recovery</h3>
            <p className="text-small text-muted-foreground">
              {issueGuidance[issue]}
            </p>
            {raw !== null && (
              <p className="text-small text-muted-foreground">
                The raw copy is unvalidated and may be unsuitable for import.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {raw !== null && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => {
                    try {
                      downloadLocal(
                        raw,
                        "subtrack-recovery-" + localDateToday() + ".txt",
                        "text/plain",
                      )
                      setFeedback({ message: "Raw recovery download started." })
                    } catch {
                      setFeedback({
                        message: "The raw copy could not be downloaded.",
                        error: true,
                      })
                    }
                  }}
                >
                  Download raw data
                </Button>
              )}
              {canRetry && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  disabled={pending || reading}
                  onClick={() => void run("retry")}
                >
                  Retry saving
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={pending || reading}
                onClick={(event) => {
                  if (hasUnsavedChanges) {
                    dialogTrigger.current = event.currentTarget
                    setDialogFeedback(null)
                    setDialog({ kind: "reload" })
                  } else void run("reload")
                }}
              >
                Reload saved data
              </Button>
            </div>
          </div>
        )}
      </CardContent>
      {dialog && (
        <ConfirmationDialog
          title={
            dialog.kind === "restore" ? "Restore backup?" : "Reload saved data?"
          }
          description={
            dialog.kind === "restore"
              ? "Restoring replaces all current subscriptions, categories, and billing preferences. Appearance and sidebar settings are stored separately."
              : "Reloading replaces this tab’s unsaved changes with the data saved in this browser."
          }
          dismissLabel="Cancel"
          confirmLabel={
            dialog.kind === "restore" ? "Replace data" : "Reload saved data"
          }
          pending={pending}
          onConfirm={() => void run(dialog.kind)}
          onDismiss={() => setDialog(null)}
          onRestoreFocus={() =>
            requestAnimationFrame(() => {
              const trigger = dialogTrigger.current
              if (trigger?.isConnected) trigger.focus()
              else exportButton.current?.focus()
            })
          }
        >
          {dialog.kind === "restore" && (
            <RestorePreview snapshot={dialog.snapshot} />
          )}
          <div className="mt-3 grid gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 justify-self-start"
              onClick={() => setDialogFeedback(exportBackup(store))}
            >
              <Download aria-hidden="true" data-icon="inline-start" />
              Export current data
            </Button>
            <DataFeedback feedback={dialogFeedback} />
          </div>
        </ConfirmationDialog>
      )}
    </Card>
  )
}

export function DataReset({ store }: { store: DomainStore }) {
  const [open, setOpen] = useState(false)
  const [phrase, setPhrase] = useState("")
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [dialogFeedback, setDialogFeedback] = useState<Feedback | null>(null)
  const fieldId = useId()

  async function reset() {
    if (phrase !== "RESET" || busy.current) return
    busy.current = true
    setPending(true)
    try {
      const result = await store.getState().resetDomainData()
      if (!result.ok) {
        setDialogFeedback({ message: result.message, error: true })
        return
      }
      setFeedback(
        result.saved
          ? { message: "Domain data reset and saved in this browser." }
          : {
              message:
                "Domain data reset in this tab only. The previous saved copy was preserved.",
              error: true,
            },
      )
      setOpen(false)
    } catch {
      setDialogFeedback({
        message:
          "The reset could not finish. Check browser storage and try again.",
        error: true,
      })
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return (
    <Card className="border-destructive/40 [--card-spacing:var(--panel-spacing)]">
      <CardHeader>
        <SettingsSectionHeading id={settingsSections.reset.id}>
          Data reset
        </SettingsSectionHeading>
        <CardDescription>
          Remove subscriptions and restore the default categories and billing
          preferences.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <Button
          ref={trigger}
          type="button"
          variant="destructive"
          className="min-h-11 justify-self-start"
          onClick={() => {
            setPhrase("")
            setFeedback(null)
            setDialogFeedback(null)
            setOpen(true)
          }}
        >
          Reset data
        </Button>
        <DataFeedback feedback={feedback} />
      </CardContent>
      {open && (
        <ConfirmationDialog
          title="Reset domain data?"
          description="This removes the saved subscription records, custom categories, and manual exchange rates. The default billing preferences will be restored. Your theme, sidebar preference, and other browser data are kept."
          dismissLabel="Cancel"
          confirmLabel="Reset domain data"
          confirmDisabled={phrase !== "RESET"}
          pending={pending}
          onConfirm={() => void reset()}
          onDismiss={() => setOpen(false)}
          onRestoreFocus={() =>
            requestAnimationFrame(() => trigger.current?.focus())
          }
        >
          <div className="mt-4 grid gap-3">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 justify-self-start"
              onClick={() => setDialogFeedback(exportBackup(store))}
            >
              <Download aria-hidden="true" data-icon="inline-start" />
              Export current data
            </Button>
            <Field id={fieldId} label="Type RESET to confirm">
              <input
                id={fieldId}
                className={fieldControl}
                value={phrase}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                readOnly={pending}
                onChange={(event) => setPhrase(event.target.value)}
              />
            </Field>
            <DataFeedback feedback={dialogFeedback} />
          </div>
        </ConfirmationDialog>
      )}
    </Card>
  )
}

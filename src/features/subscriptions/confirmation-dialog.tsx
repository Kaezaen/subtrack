import { AlertDialog } from "radix-ui"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"

export function ConfirmationDialog({
  title,
  description,
  confirmLabel,
  dismissLabel,
  pending,
  confirmDisabled,
  error,
  children,
  onConfirm,
  onDismiss,
  onRestoreFocus,
}: {
  title: string
  description: string
  confirmLabel: string
  dismissLabel: string
  pending?: boolean
  confirmDisabled?: boolean
  error?: string
  children?: ReactNode
  onConfirm: () => void
  onDismiss: () => void
  onRestoreFocus: () => void
}) {
  return (
    <AlertDialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !pending) onDismiss()
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[60] bg-(--scrim) duration-(--duration-fast) motion-safe:data-open:animate-in motion-safe:data-open:fade-in-0" />
        <AlertDialog.Content
          data-slot="alert-dialog-content"
          className="confirmation-panel fixed inset-x-4 top-1/2 z-[61] mx-auto max-w-md -translate-y-1/2 overflow-y-auto overscroll-contain rounded-[1.375rem] border bg-popover p-5 text-popover-foreground shadow-(--elevation-overlay) duration-(--duration-fast) ease-(--ease-shell) motion-safe:data-open:animate-in motion-safe:data-open:fade-in-0 sm:p-6"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            onRestoreFocus()
          }}
        >
          <AlertDialog.Title className="text-lg font-semibold tracking-tight">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">
            {description}
          </AlertDialog.Description>
          {children}
          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button
                variant="outline"
                className="h-auto min-h-11 grow whitespace-normal sm:grow-0"
                disabled={pending}
              >
                {dismissLabel}
              </Button>
            </AlertDialog.Cancel>
            <Button
              variant="destructive"
              className="h-auto min-h-11 grow whitespace-normal sm:grow-0"
              disabled={pending || confirmDisabled}
              onClick={onConfirm}
            >
              {pending ? "Working…" : confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

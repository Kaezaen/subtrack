import { cn } from "cn"
import type { ReactNode } from "react"

export const fieldControl =
  "min-h-11 w-full min-w-0 rounded-[0.8125rem] border border-input bg-card px-3 py-2 text-base text-card-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring aria-invalid:border-destructive sm:text-sm"

export const sheetLayout =
  "subscription-sheet gap-0 rounded-t-(--surface-radius) border transition-none min-[700px]:mx-auto min-[700px]:max-h-[calc(100dvh-2rem)] min-[700px]:w-[min(31.25rem,calc(100%-2rem))] min-[700px]:-translate-y-1/2 min-[700px]:rounded-(--surface-radius) data-[side=bottom]:min-[700px]:top-1/2 data-[side=bottom]:min-[700px]:bottom-auto data-[side=bottom]:min-[700px]:data-open:slide-in-from-bottom-0 data-[side=bottom]:min-[700px]:data-closed:slide-out-to-bottom-0"

export type Feedback = { message: string; error?: boolean }

export function SubscriptionFeedback({
  feedback,
}: {
  feedback: Feedback | null
}) {
  return (
    <div
      role="status"
      aria-atomic="true"
      className={
        feedback
          ? "text-sm" +
            (feedback.error ? " text-destructive" : " text-muted-foreground")
          : "sr-only"
      }
    >
      {feedback?.message}
    </div>
  )
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("grid min-w-0 content-start gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && (
        <p id={id + "-hint"} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={id + "-error"} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

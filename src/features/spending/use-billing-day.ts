import { useSyncExternalStore } from "react"
import { localDateToday } from "@/features/subscriptions/subscription-model"

function subscribeToBillingDay(onChange: () => void) {
  let timeout: number

  function schedule() {
    window.clearTimeout(timeout)
    const now = new Date()
    const nextDay = new Date(now.getTime())
    nextDay.setHours(24, 0, 0, 0)
    // Recheck the clock periodically so a timezone or system clock change can
    // also update a tab that has stayed visible.
    timeout = window.setTimeout(
      check,
      Math.min(nextDay.getTime() - now.getTime(), 60_000),
    )
  }

  function check() {
    onChange()
    schedule()
  }

  schedule()
  window.addEventListener("focus", check)
  document.addEventListener("visibilitychange", check)
  return () => {
    window.clearTimeout(timeout)
    window.removeEventListener("focus", check)
    document.removeEventListener("visibilitychange", check)
  }
}

export function useBillingDay() {
  return useSyncExternalStore(
    subscribeToBillingDay,
    localDateToday,
    localDateToday,
  )
}

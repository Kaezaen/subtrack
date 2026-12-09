import { getSpendingSummary } from "@/domain/spending"
import type { DomainState } from "@/state/domain-store"

export function selectSubscriptions({
  data,
}: DomainState): DomainState["data"]["subscriptions"] {
  return data.subscriptions
}

export function selectSpendingSummary({ data }: DomainState) {
  return getSpendingSummary(data.subscriptions, data.settings)
}

export function selectSpendingDataUnavailable({
  data,
  persistence,
}: DomainState) {
  return (
    data.subscriptions.length === 0 &&
    persistence.issue !== null &&
    !persistence.hasUnsavedChanges
  )
}

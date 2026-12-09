import { PieChart } from "lucide-react"
import { lazy, useState } from "react"
import { EmptyState } from "@/components/empty-state"
import type { Category } from "@/domain/schemas"
import type {
  getRecurringSpendingReport,
  SpendingTotal,
} from "@/domain/spending"
import { ChartFrame } from "./chart-frame"
import {
  formatShare,
  SpendingPanel,
  TotalCell,
  WindowControls,
} from "./spending-ui"

const CategoryDonut = lazy(async () => ({
  default: (await import("./spending-charts")).CategoryDonut,
}))

type CategorySpending = ReturnType<
  typeof getRecurringSpendingReport
>["categories"][number]

const periodOptions = [
  { value: "monthly", label: "Monthly" },
  { value: "annual", label: "Annual" },
] as const

export function categorySpendingRows(
  groups: readonly CategorySpending[],
  categories: readonly Readonly<Category>[],
) {
  const categoryById = new Map(
    categories.map((category) => [category.id, category]),
  )
  return groups
    .map((group) => {
      const category = categoryById.get(group.categoryId)
      return {
        ...group,
        name: category?.name ?? group.categoryId,
        color: category
          ? "color-mix(in oklab, " + category.color + " 84%, var(--foreground))"
          : "var(--primary)",
      }
    })
    .sort((a, b) => (b.shareTenths ?? -1) - (a.shareTenths ?? -1))
}

export function CategoryBreakdown({
  groups,
  categories,
  monthly,
  annual,
}: {
  groups: readonly CategorySpending[]
  categories: readonly Readonly<Category>[]
  monthly: SpendingTotal
  annual: SpendingTotal
}) {
  const [mode, setMode] = useState<"monthly" | "annual">("monthly")
  const total = mode === "monthly" ? monthly : annual
  const rows = categorySpendingRows(groups, categories)
  const legend = (
    <ul aria-label="Category spending and shares" className="min-w-0 divide-y">
      {rows.map((row) => {
        const amount = row[mode]
        return (
          <li
            key={row.categoryId}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-start gap-x-3 gap-y-1 py-2.5 text-small"
          >
            <span className="flex min-w-0 items-start gap-2 font-medium [overflow-wrap:anywhere]">
              <span
                className="mt-1.5 size-2 shrink-0 rounded-full"
                aria-hidden="true"
                style={{ backgroundColor: row.color }}
              />
              <span className="min-w-0">
                {row.name}
                {!amount.complete && (
                  <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                    Missing{" "}
                    {amount.unconverted
                      .map(({ currency }) => currency)
                      .join(", ")}{" "}
                    rates
                  </span>
                )}
              </span>
            </span>
            <span className="min-w-0 text-right [overflow-wrap:anywhere]">
              <TotalCell total={amount} />
              {row.shareTenths !== null && amount.amountMinor !== null && (
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {formatShare(row.shareTenths)}
                </span>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )

  return (
    <SpendingPanel
      title="Spending by category"
      description={
        mode === "monthly"
          ? "Normalized monthly costs by category."
          : "Projected annual costs by category."
      }
      controls={
        rows.length > 0 && (
          <WindowControls
            label="Category spending period"
            value={mode}
            options={periodOptions}
            onChange={setMode}
          />
        )
      }
    >
      {rows.length === 0 ? (
        <EmptyState
          icon={PieChart}
          headingLevel={3}
          title="No category spending yet"
          description="Active subscriptions will appear in the breakdown."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-b pb-3 text-small">
            <span className="font-medium">
              {total.complete
                ? "Total represented spending"
                : "Known converted subtotal"}
            </span>
            <span>
              <TotalCell total={total} />
            </span>
            {!total.complete && total.amountMinor !== null && (
              <p className="basis-full text-xs text-muted-foreground">
                Shares are based on the known converted subtotal.
              </p>
            )}
          </div>
          {rows.some((row) => row.exactKnownAnnual.numerator > 0n) ? (
            <div className="grid min-w-0 items-start gap-2 min-[540px]:grid-cols-[minmax(8rem,0.85fr)_minmax(0,1.15fr)]">
              <div className="mx-auto aspect-square w-full max-w-60 min-w-0">
                <ChartFrame>
                  <CategoryDonut
                    currency={total.currency}
                    data={rows.map((row) => ({
                      id: row.categoryId,
                      label: row.name,
                      fill: row.color,
                      amountMinor: row[mode].amountMinor,
                      exactWeight: row.exactKnownAnnual,
                      incomplete: !row[mode].complete,
                    }))}
                  />
                </ChartFrame>
              </div>
              {legend}
            </div>
          ) : (
            <>
              <p className="mt-3 text-small text-muted-foreground">
                {total.amountMinor === null
                  ? "Add the missing exchange rates to compare category costs."
                  : "There is no positive converted spending to divide into shares."}
              </p>
              {legend}
            </>
          )}
        </>
      )}
    </SpendingPanel>
  )
}

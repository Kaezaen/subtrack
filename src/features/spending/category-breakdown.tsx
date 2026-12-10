import { useState } from "react"
import type { Category } from "@/domain/schemas"
import type {
  getRecurringSpendingReport,
  SpendingTotal,
} from "@/domain/spending"
import { categoryDisplayColor } from "@/features/subscriptions/subscription-list"
import { ReportTable } from "./report-table"
import {
  formatShare,
  formatUnconvertedAmounts,
  SpendingPanel,
  spendingTextLink,
  TotalCell,
  WindowControls,
} from "./spending-ui"

type CategorySpending = ReturnType<
  typeof getRecurringSpendingReport
>["categories"][number]

const periodOptions = [
  { value: "monthly", label: "Monthly" },
  { value: "annual", label: "Annual" },
] as const

function categorySpendingRows(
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
        color: categoryDisplayColor(category) ?? "var(--chart-1)",
      }
    })
    .sort((a, b) => (b.shareTenths ?? -1) - (a.shareTenths ?? -1))
}

export function CategoryBreakdown({
  groups,
  categories,
  monthly,
  annual,
  variant = "plain",
}: {
  groups: readonly CategorySpending[]
  categories: readonly Readonly<Category>[]
  monthly: SpendingTotal
  annual: SpendingTotal
  variant?: "surface" | "plain"
}) {
  const [mode, setMode] = useState<"monthly" | "annual">("monthly")
  const total = mode === "monthly" ? monthly : annual
  const rows = categorySpendingRows(groups, categories)
  const segments = rows.filter(
    ({ exactKnownAnnual }) => exactKnownAnnual.numerator > 0n,
  )

  return (
    <SpendingPanel
      title="Spending by category"
      description={
        total.complete
          ? mode === "monthly"
            ? "Monthly estimates"
            : "Annual projections"
          : mode === "monthly"
            ? "Known monthly amounts"
            : "Known annual amounts"
      }
      variant={variant}
    >
      {segments.length > 0 && (
        <div
          aria-hidden="true"
          className="mb-3 flex h-[11px] gap-0.5 overflow-hidden rounded-full"
        >
          {segments.map(({ categoryId, color, exactKnownAnnual }) => (
            <span
              key={categoryId}
              className="min-w-0 basis-0"
              style={{
                backgroundColor: color,
                flexGrow:
                  Number(exactKnownAnnual.numerator) /
                  Number(exactKnownAnnual.denominator),
              }}
            />
          ))}
        </div>
      )}
      <ul aria-label="Category amounts" className="min-w-0">
        {rows.map((row) => (
          <li
            key={row.categoryId}
            className="grid min-h-8 min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,46%)] items-baseline gap-2 py-1.5 text-small"
          >
            <span className="flex min-w-0 items-baseline gap-2 wrap-anywhere">
              <span
                className="size-2 shrink-0 self-baseline rounded-full"
                aria-hidden="true"
                style={{ backgroundColor: row.color }}
              />
              {row.name}
            </span>
            <span className="text-right text-caption font-medium wrap-anywhere">
              <TotalCell total={row[mode]} />
            </span>
          </li>
        ))}
      </ul>
      {!total.complete && (
        <p className="mt-3 text-caption wrap-anywhere text-muted-foreground">
          {formatUnconvertedAmounts(total)} awaiting conversion.
        </p>
      )}
      <details className="group mt-1">
        <summary className={spendingTextLink + " min-h-9 text-caption"}>
          <span className="group-open:hidden">View category details</span>
          <span className="hidden group-open:inline">
            Hide category details
          </span>
        </summary>
        {variant === "surface" && (
          <>
            <WindowControls
              className="mt-1"
              label="Category spending period"
              value={mode}
              options={periodOptions}
              onChange={setMode}
            />
            <p className="mt-2 text-small wrap-anywhere">
              {total.complete
                ? "Total represented spending"
                : "Known converted subtotal"}{" "}
              <TotalCell total={total} />
            </p>
          </>
        )}
        {!total.complete && total.amountMinor !== null && (
          <p className="mt-2 text-caption text-muted-foreground">
            Shares use the known converted subtotal.
          </p>
        )}
        <ReportTable
          label="Recurring spending by category"
          headings={[
            "Category",
            "Active",
            "Monthly estimate",
            "Annual projection",
            "Share",
          ]}
          numericColumns={[1, 2, 3, 4]}
          rows={rows.map((row) => ({
            id: row.categoryId,
            cells: [
              <>
                {row.name}
                {!row[mode].complete && (
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    {formatUnconvertedAmounts(row[mode])} awaiting conversion
                  </span>
                )}
              </>,
              <span className="tabular-nums">
                {row.activeSubscriptionCount}
              </span>,
              <TotalCell total={row.monthly} />,
              <TotalCell total={row.annual} />,
              <span className="tabular-nums">
                {formatShare(
                  row[mode].amountMinor === null ? null : row.shareTenths,
                )}
              </span>,
            ],
          }))}
        />
      </details>
    </SpendingPanel>
  )
}

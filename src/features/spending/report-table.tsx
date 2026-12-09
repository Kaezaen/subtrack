import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { reportCell } from "./spending-ui"

export function ReportTable({
  label,
  headings,
  numericColumns,
  rows,
}: {
  label: string
  headings: readonly string[]
  numericColumns?: readonly number[]
  rows: readonly { id: string; cells: readonly ReactNode[] }[]
}) {
  return (
    <table role="table" className="block w-full border-collapse sm:table">
      <caption className="sr-only">{label}</caption>
      <thead
        role="rowgroup"
        className="sr-only text-muted-foreground sm:not-sr-only sm:table-header-group"
      >
        <tr role="row" className="border-b">
          {headings.map((heading, index) => (
            <th
              key={heading}
              role="columnheader"
              scope="col"
              className={cn(
                reportCell,
                "font-medium",
                numericColumns?.includes(index) && "sm:text-right",
              )}
            >
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block divide-y sm:table-row-group">
        {rows.map(({ id, cells }) => (
          <tr
            key={id}
            role="row"
            className="grid grid-cols-2 gap-x-3 gap-y-2 py-3 sm:table-row"
          >
            <th
              scope="row"
              role="rowheader"
              className="col-span-2 min-w-0 text-left align-top text-small font-semibold [overflow-wrap:anywhere] sm:py-2.5 sm:pr-2"
            >
              {cells[0]}
            </th>
            {cells.slice(1).map((cell, index) => (
              <td
                key={headings[index + 1]}
                role="cell"
                className={cn(
                  "min-w-0 align-top text-small [overflow-wrap:anywhere] sm:px-2 sm:py-2.5 sm:last:pr-0",
                  numericColumns?.includes(index + 1) && "sm:text-right",
                )}
              >
                <span
                  aria-hidden="true"
                  className="block text-xs text-muted-foreground sm:hidden"
                >
                  {headings[index + 1]}
                </span>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

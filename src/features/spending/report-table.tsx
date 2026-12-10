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
    <div className="@container/report min-w-0">
      <table
        role="table"
        className="block w-full border-collapse @xl/report:table"
      >
        <caption className="sr-only">{label}</caption>
        <thead
          role="rowgroup"
          className="sr-only text-muted-foreground @xl/report:not-sr-only @xl/report:table-header-group"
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
                  numericColumns?.includes(index) && "@xl/report:text-right",
                )}
              >
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody
          role="rowgroup"
          className="block divide-y @xl/report:table-row-group"
        >
          {rows.map(({ id, cells }) => (
            <tr
              key={id}
              role="row"
              className="grid grid-cols-2 gap-x-3 gap-y-2 py-3 @xl/report:table-row"
            >
              <th
                scope="row"
                role="rowheader"
                className="col-span-2 min-w-0 text-left align-top text-small font-semibold [overflow-wrap:anywhere] @xl/report:py-2.5 @xl/report:pr-2"
              >
                {cells[0]}
              </th>
              {cells.slice(1).map((cell, index) => (
                <td
                  key={headings[index + 1]}
                  role="cell"
                  className={cn(
                    "min-w-0 align-top text-small [overflow-wrap:anywhere] @xl/report:px-2 @xl/report:py-2.5 @xl/report:last:pr-0",
                    numericColumns?.includes(index + 1) &&
                      "@xl/report:text-right",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="block text-xs text-muted-foreground @xl/report:hidden"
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
    </div>
  )
}

import {
  Bar,
  type BarShapeProps,
  BarChart,
  CartesianGrid,
  matchByDataKey,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  useXAxisScale,
  useYAxisScale,
  XAxis,
  YAxis,
} from "recharts"
import { type CurrencyCode, currencyFractionDigits } from "@/domain/currencies"
import { formatMinorUnits } from "@/domain/money"

type SpendingChartDatum = {
  id: string
  label: string
  amountMinor: bigint | null
  incomplete: boolean
  partialStart: boolean
}

type ChartProps = {
  data: readonly SpendingChartDatum[]
  currency: CurrencyCode
}

const matchById = matchByDataKey("id")
const keyboardDescription =
  "Use the left and right arrow keys to explore values."

function renderSpendingTooltip({ data, currency }: ChartProps) {
  return ({ active, activeIndex }: TooltipContentProps) => {
    const datum =
      active && activeIndex != null ? data[Number(activeIndex)] : null
    if (!datum) return null

    return (
      <div
        role="status"
        className="grid max-w-52 gap-0.5 rounded-lg border bg-popover px-3 py-2 text-caption text-popover-foreground shadow-(--elevation-overlay)"
      >
        <span className="wrap-anywhere font-medium">{datum.label}</span>
        <span className="wrap-anywhere tabular-nums">
          {datum.amountMinor === null
            ? "Unavailable"
            : formatMinorUnits(datum.amountMinor, currency)}
        </span>
        {datum.incomplete && (
          <span className="text-muted-foreground">
            {datum.amountMinor === null
              ? "Exchange rate missing"
              : "Partial amount · exchange rates missing"}
          </span>
        )}
      </div>
    )
  }
}

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

function formatMonthTick(id: string) {
  return months[Number(id.slice(5, 7)) - 1]
}

const compactAxisNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
})

const axisTick = {
  fill: "var(--muted-foreground)",
  className: "text-[0.6875rem] tabular-nums",
}
const barCursor = { fill: "var(--accent)" }

function ProjectionBar({ x, y, width, height, payload }: BarShapeProps) {
  if (height <= 0) return null

  const datum: { partialStart?: boolean } | undefined = payload
  const partialStart = datum?.partialStart === true
  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      radius={[6, 6, 0, 0]}
      fill="var(--chart-1)"
      fillOpacity={partialStart ? 0.5 : 0.83}
      stroke={partialStart ? "var(--primary)" : "none"}
      strokeDasharray={partialStart ? "3 2" : undefined}
    />
  )
}

function ProjectionAnnotations({
  data,
  formatAmount,
}: Pick<ChartProps, "data"> & { formatAmount: (value: number) => string }) {
  const xScale = useXAxisScale()
  const yScale = useYAxisScale()
  const baseline = yScale?.(0)
  if (!xScale || !yScale || baseline == null) return null

  return (
    <g aria-hidden="true" pointerEvents="none">
      {data.map(({ id, amountMinor, incomplete }) => {
        const x = xScale(id, { position: "middle" })
        if (x == null) return null

        if (amountMinor === null) {
          return (
            <path
              key={id}
              d={`M${x - 3},${baseline - 10}l6,6m0,-6l-6,6`}
              stroke="var(--warning)"
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          )
        }
        const y = yScale(Number(amountMinor))
        if (y == null) return null
        return (
          <g key={id}>
            <text
              x={x}
              y={y - 6}
              textAnchor="middle"
              fill="var(--foreground)"
              className="text-[0.625rem] font-semibold tabular-nums"
            >
              {formatAmount(Number(amountMinor))}
            </text>
            {amountMinor === 0n && (
              <line
                x1={x - 4}
                x2={x + 4}
                y1={baseline}
                y2={baseline}
                stroke="var(--chart-1)"
                strokeWidth={2}
                strokeDasharray={incomplete ? "2 1" : undefined}
              />
            )}
          </g>
        )
      })}
    </g>
  )
}

export function ProjectionBars({ data, currency }: ChartProps) {
  if (data.length === 0) return null

  const geometry = data.map(({ id, amountMinor, partialStart }) => ({
    id,
    value: amountMinor === null ? null : Number(amountMinor),
    partialStart,
  }))
  const hasBar = geometry.some(({ value }) => value !== null && value > 0)
  const currencyScale = 10 ** currencyFractionDigits[currency]

  function formatAmountTick(amountMinor: number) {
    const amount = amountMinor / currencyScale
    return amount >= 1e15
      ? amount.toExponential(1)
      : compactAxisNumber.format(amount)
  }
  const partialStart = data.find((datum) => datum.partialStart)?.id
  const partialTotals = new Set(
    data
      .filter(
        ({ incomplete, amountMinor }) => incomplete && amountMinor !== null,
      )
      .map(({ id }) => id),
  )

  return (
    <ResponsiveContainer>
      <BarChart
        data={geometry}
        title={`Scheduled spending by month in ${currency}`}
        desc={keyboardDescription}
        margin={{ top: 14, right: 4, bottom: 0, left: 0 }}
        barCategoryGap="20%"
      >
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="id"
          interval={0}
          tickFormatter={(id: string) =>
            formatMonthTick(id) +
            (id === partialStart ? "*" : "") +
            (partialTotals.has(id) ? "†" : "")
          }
          tick={axisTick}
          tickLine={false}
          axisLine={{ stroke: "var(--border)" }}
          tickMargin={8}
          height={31}
        />
        <YAxis
          allowDecimals={false}
          domain={hasBar ? [0, "auto"] : [0, 1]}
          ticks={hasBar ? undefined : [0]}
          tickCount={5}
          tickFormatter={formatAmountTick}
          tick={axisTick}
          tickMargin={4}
          tickLine={false}
          axisLine={false}
          width="auto"
        />
        <Bar
          dataKey="value"
          maxBarSize={46}
          fill="var(--chart-1)"
          shape={ProjectionBar}
          animationMatchBy={matchById}
          isAnimationActive={false}
        />
        <ProjectionAnnotations data={data} formatAmount={formatAmountTick} />
        <Tooltip
          content={renderSpendingTooltip({ data, currency })}
          cursor={barCursor}
          filterNull={false}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

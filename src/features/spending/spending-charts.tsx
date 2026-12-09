import {
  Bar,
  type BarShapeProps,
  BarChart,
  CartesianGrid,
  matchByDataKey,
  Pie,
  PieChart,
  type PieSectorShapeProps,
  Rectangle,
  ResponsiveContainer,
  Sector,
  Tooltip,
  type TooltipContentProps,
  useXAxisScale,
  useYAxisScale,
  XAxis,
  YAxis,
} from "recharts"
import { type CurrencyCode, currencyFractionDigits } from "@/domain/currencies"
import { type ExactMinor, formatMinorUnits } from "@/domain/money"

export type SpendingChartDatum = {
  id: string
  label: string
  amountMinor: bigint | null
  exactWeight?: ExactMinor
  fill?: string
  incomplete?: boolean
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

function CategorySector({ isActive, ...geometry }: PieSectorShapeProps) {
  return (
    <Sector
      {...geometry}
      stroke={isActive ? "var(--foreground)" : "var(--card)"}
      strokeWidth={isActive ? 2 : 1}
    />
  )
}

export function CategoryDonut({ data, currency }: ChartProps) {
  const visible = data.filter(
    ({ amountMinor, exactWeight }) =>
      (exactWeight?.numerator ?? amountMinor ?? 0n) > 0n,
  )
  if (visible.length === 0) return null

  const geometry = visible.map(
    ({ id, label, amountMinor, fill, exactWeight }) => ({
      id,
      label,
      value: exactWeight
        ? Number(exactWeight.numerator) / Number(exactWeight.denominator)
        : Number(amountMinor),
      fill: fill ?? "var(--chart-1)",
    }),
  )

  return (
    <ResponsiveContainer>
      <PieChart
        data={geometry}
        title="Category spending chart"
        desc={keyboardDescription}
      >
        <Pie
          data={geometry}
          dataKey="value"
          nameKey="label"
          rootTabIndex={-1}
          innerRadius="68%"
          outerRadius="96%"
          startAngle={90}
          endAngle={-270}
          shape={CategorySector}
          animationMatchBy={matchById}
          isAnimationActive={false}
        />
        <Tooltip
          content={renderSpendingTooltip({ data: visible, currency })}
          isAnimationActive={false}
        />
      </PieChart>
    </ResponsiveContainer>
  )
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
  return `${months[Number(id.slice(5, 7)) - 1]} ’${id.slice(2, 4)}`
}

const compactAxisNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
})

const axisTick = {
  fill: "var(--muted-foreground)",
  className: "text-caption tabular-nums",
}
const barCursor = { fill: "var(--accent)" }

function ProjectionBar({ x, y, width, height, payload }: BarShapeProps) {
  if (height <= 0) return null

  const datum: { incomplete?: boolean } | undefined = payload
  const partial = datum?.incomplete === true
  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      radius={[3, 3, 0, 0]}
      fill="var(--chart-1)"
      fillOpacity={partial ? 0.78 : 1}
      stroke={partial ? "var(--chart-1)" : "none"}
      strokeWidth={partial ? 1.5 : undefined}
      strokeDasharray={partial ? "4 2" : undefined}
    />
  )
}

function ProjectionBaselineMarkers({ data }: Pick<ChartProps, "data">) {
  const xScale = useXAxisScale()
  const y = useYAxisScale()?.(0)
  if (!xScale || y == null) return null

  return (
    <g aria-hidden="true" pointerEvents="none">
      {data.map(({ id, amountMinor, incomplete }) => {
        const x = xScale(id, { position: "middle" })
        if (x == null || (amountMinor !== null && amountMinor !== 0n))
          return null

        return amountMinor === null ? (
          <path
            key={id}
            d={`M${x - 3},${y - 10}l6,6m0,-6l-6,6`}
            stroke="var(--warning)"
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        ) : (
          <line
            key={id}
            x1={x - 4}
            x2={x + 4}
            y1={y}
            y2={y}
            stroke="var(--chart-1)"
            strokeWidth={2}
            strokeDasharray={incomplete ? "2 1" : undefined}
          />
        )
      })}
    </g>
  )
}

export function ProjectionBars({ data, currency }: ChartProps) {
  if (data.length === 0) return null

  const geometry = data.map(({ id, amountMinor, incomplete }) => ({
    id,
    value: amountMinor === null ? null : Number(amountMinor),
    incomplete,
  }))
  const hasBar = geometry.some(({ value }) => value !== null && value > 0)
  const currencyScale = 10 ** currencyFractionDigits[currency]

  function formatAmountTick(amountMinor: number) {
    const amount = amountMinor / currencyScale
    return amount >= 1e15
      ? amount.toExponential(1)
      : compactAxisNumber.format(amount)
  }

  return (
    <ResponsiveContainer>
      <BarChart
        data={geometry}
        title={`Scheduled spending by month in ${currency}`}
        desc={keyboardDescription}
        margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
        barCategoryGap="26%"
      >
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="id"
          interval="preserveStartEnd"
          tickFormatter={formatMonthTick}
          tick={axisTick}
          tickLine={false}
          axisLine={{ stroke: "var(--input)" }}
          minTickGap={10}
          tickMargin={8}
          height={28}
        />
        <YAxis
          allowDecimals={false}
          domain={hasBar ? [0, "auto"] : [0, 1]}
          ticks={hasBar ? undefined : [0]}
          tickCount={4}
          tickFormatter={formatAmountTick}
          tick={axisTick}
          tickMargin={8}
          tickLine={false}
          axisLine={false}
          width="auto"
        />
        <Bar
          dataKey="value"
          maxBarSize={56}
          fill="var(--chart-1)"
          shape={ProjectionBar}
          animationMatchBy={matchById}
          isAnimationActive={false}
        />
        <ProjectionBaselineMarkers data={data} />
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

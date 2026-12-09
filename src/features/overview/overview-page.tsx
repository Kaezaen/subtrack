import {
  CalendarClock,
  CircleDollarSign,
  Layers,
  ListChecks,
  TrendingUp,
} from "lucide-react"
import { navigation } from "@/app/navigation"
import { EmptyState } from "@/components/empty-state"
import { MetricCard } from "@/components/metric-card"
import { PageHeader } from "@/components/page-header"

export function OverviewPage() {
  return (
    <>
      <PageHeader
        title={navigation.overview.title}
        description="Your recurring expenses and upcoming payments, in one place."
      />

      <section aria-labelledby="spending-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2
            id="spending-heading"
            className="text-section-title font-semibold tracking-[-0.025em]"
          >
            Spending snapshot
          </h2>
          <p className="text-small text-muted-foreground">
            Estimates will appear after you add subscriptions.
          </p>
        </div>
        <dl className="grid divide-y rounded-lg border bg-card text-card-foreground sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <MetricCard
            icon={CircleDollarSign}
            label="Monthly estimate"
            description="Normalized monthly cost"
          />
          <MetricCard
            icon={TrendingUp}
            label="Annual projection"
            description="Estimated recurring cost per year"
          />
          <MetricCard
            icon={Layers}
            label="Active subscriptions"
            description="Services included in projections"
          />
        </dl>
      </section>

      <div className="grid gap-(--panel-gap) md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="subscriptions-heading"
          className="rounded-lg border bg-card text-card-foreground"
        >
          <h2
            id="subscriptions-heading"
            className="border-b px-(--panel-spacing) py-4 text-component-title font-semibold"
          >
            Subscriptions
          </h2>
          <div className="p-(--panel-spacing)">
            <EmptyState
              headingLevel={3}
              icon={ListChecks}
              title="Subscription tracking is coming"
              description="The services you add will appear here with their prices and billing frequencies."
            />
          </div>
        </section>
        <section
          aria-labelledby="payments-heading"
          className="rounded-lg border bg-card text-card-foreground"
        >
          <h2
            id="payments-heading"
            className="border-b px-(--panel-spacing) py-4 text-component-title font-semibold"
          >
            Upcoming payments
          </h2>
          <div className="p-(--panel-spacing)">
            <EmptyState
              headingLevel={3}
              icon={CalendarClock}
              title="Billing dates will appear here"
              description="See what’s due over the next 7 and 30 days once billing is available."
            />
          </div>
        </section>
      </div>
    </>
  )
}

import {
  ArrowLeft,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  FileQuestion,
  ListChecks,
  type LucideIcon,
} from "lucide-react"
import { Link } from "react-router"
import { navigation } from "@/app/navigation"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"

type PlaceholderPageProps = {
  title: string
  description: string
  icon: LucideIcon
  stateTitle: string
  stateDescription: string
}

function PlaceholderPage({
  title,
  description,
  icon,
  stateTitle,
  stateDescription,
}: PlaceholderPageProps) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="rounded-lg border bg-card p-(--panel-spacing) text-card-foreground">
        <EmptyState
          icon={icon}
          title={stateTitle}
          description={stateDescription}
        />
      </div>
    </>
  )
}

export function SubscriptionsPage() {
  return (
    <PlaceholderPage
      title={navigation.subscriptions.title}
      description="Track the services you pay for and when they renew."
      icon={ListChecks}
      stateTitle="Subscription management is planned for a later phase"
      stateDescription="You’ll be able to add services, record their prices, and keep billing details together."
    />
  )
}

export function CalendarPage() {
  return (
    <PlaceholderPage
      title={navigation.calendar.title}
      description="See when recurring payments are scheduled."
      icon={CalendarDays}
      stateTitle="The billing calendar is planned for a later phase"
      stateDescription="Scheduled bills will appear by date when billing is available."
    />
  )
}

export function AnalyticsPage() {
  return (
    <PlaceholderPage
      title={navigation.analytics.title}
      description="Understand how your recurring spending adds up."
      icon={ChartNoAxesColumnIncreasing}
      stateTitle="Spending reports are planned for a later phase"
      stateDescription="Once tracking is available, this page will show how spending breaks down by category and billing frequency."
    />
  )
}

export function NotFoundPage() {
  return (
    <>
      <PageHeader
        title="Page not found"
        description="We couldn’t find a Subtrack page at this address."
      />
      <div className="rounded-lg border bg-card p-(--panel-spacing) text-card-foreground">
        <EmptyState
          icon={FileQuestion}
          title="Return to your workspace"
          description="Open Overview or choose another page from the navigation."
          action={
            <Button asChild variant="outline" className="min-h-11">
              <Link to={navigation.overview.path}>
                <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                Back to Overview
              </Link>
            </Button>
          }
        />
      </div>
    </>
  )
}

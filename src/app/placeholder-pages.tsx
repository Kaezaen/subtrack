import { ArrowLeft, FileQuestion } from "lucide-react"
import { Link } from "react-router"
import { navigation } from "@/app/navigation"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"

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

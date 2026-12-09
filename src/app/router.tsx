import { ArrowLeft } from "lucide-react"
import { Link, type RouteObject } from "react-router"
import { App } from "@/app/app"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

const pages = [
  {
    path: "/",
    title: "Dashboard",
    description: "The subscription overview is planned for a later phase.",
  },
  {
    path: "/subscriptions",
    title: "Subscriptions",
    description: "Subscription management is planned for a later phase.",
  },
  {
    path: "/calendar",
    title: "Calendar",
    description: "The billing calendar is planned for a later phase.",
  },
  {
    path: "/analytics",
    title: "Analytics",
    description: "Spending reports are planned for a later phase.",
  },
  {
    path: "/settings",
    title: "Settings",
    description: "Preferences and data controls are planned for a later phase.",
  },
]

function PlaceholderPage({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <Card>
      <CardHeader>
        <h1 className="text-xl font-semibold">{title}</h1>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}

function NotFoundPage() {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <Button asChild variant="outline">
        <Link to="/">
          <ArrowLeft aria-hidden="true" data-icon="inline-start" />
          Back to dashboard
        </Link>
      </Button>
    </div>
  )
}

export const routes: RouteObject[] = [
  {
    element: <App pages={pages} />,
    children: [
      ...pages.map(({ path, title, description }) => ({
        path,
        element: <PlaceholderPage title={title} description={description} />,
      })),
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]

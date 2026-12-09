import type { RouteObject } from "react-router"
import { AppShell } from "@/app/app"
import { navigation } from "@/app/navigation"
import { NotFoundPage } from "@/app/placeholder-pages"
import { AnalyticsPage } from "@/features/analytics/analytics-page"
import { CalendarPage } from "@/features/calendar/calendar-page"
import { OverviewPage } from "@/features/overview/overview-page"
import { SettingsPage } from "@/features/settings/settings-page"
import { SubscriptionsPage } from "@/features/subscriptions/subscriptions-page"

const pages = [
  { ...navigation.overview, Component: OverviewPage },
  { ...navigation.subscriptions, Component: SubscriptionsPage },
  { ...navigation.calendar, Component: CalendarPage },
  { ...navigation.analytics, Component: AnalyticsPage },
  { ...navigation.settings, Component: SettingsPage },
]

export const routes: RouteObject[] = [
  {
    Component: AppShell,
    children: [
      ...pages.map(({ path, title, Component }) => ({
        path,
        handle: title,
        Component,
      })),
      { path: "*", handle: "Page not found", Component: NotFoundPage },
    ],
  },
]

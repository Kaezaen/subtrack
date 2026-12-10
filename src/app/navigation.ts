import {
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  LayoutDashboard,
  List,
  Settings,
} from "lucide-react"

export const navigation = {
  overview: { path: "/", title: "Overview", icon: LayoutDashboard },
  subscriptions: { path: "/subscriptions", title: "Subscriptions", icon: List },
  calendar: { path: "/calendar", title: "Calendar", icon: CalendarDays },
  analytics: {
    path: "/analytics",
    title: "Analytics",
    icon: ChartNoAxesColumnIncreasing,
  },
  settings: { path: "/settings", title: "Settings", icon: Settings },
} as const

export type NavigationItem = (typeof navigation)[keyof typeof navigation]

export const navigationItems = [
  navigation.overview,
  navigation.subscriptions,
  navigation.calendar,
  navigation.analytics,
  navigation.settings,
]

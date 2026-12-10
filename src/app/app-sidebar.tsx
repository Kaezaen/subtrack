import {
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Smartphone,
} from "lucide-react"
import { Link } from "react-router"
import { navigationItems } from "@/app/navigation"
import { NavigationLink } from "@/app/navigation-links"
import { BrandMark } from "@/components/brand-mark"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

type AppSidebarProps = {
  collapsed: boolean
  onToggle?: () => void
}

export function AppSidebar({ collapsed, onToggle }: AppSidebarProps) {
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar"

  return (
    <aside className="app-sidebar" aria-label="Sidebar">
      <div
        className={cn(
          "flex min-h-[4.75rem] shrink-0 items-center gap-2",
          collapsed ? "flex-col justify-center py-3" : "px-1.5",
        )}
      >
        <BrandMark className="shrink-0" />
        <span
          translate="no"
          className={cn(
            "min-w-0 grow text-xl leading-tight font-semibold tracking-[-0.04em] text-foreground [overflow-wrap:anywhere]",
            collapsed && "sr-only",
          )}
        >
          subtrack<span className="text-primary">.</span>
        </span>
        {onToggle ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={toggleLabel}
                aria-expanded={!collapsed}
                aria-controls="sidebar-navigation"
                onClick={onToggle}
                className="shrink-0"
              >
                <Icon aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">{toggleLabel}</TooltipContent>
          </Tooltip>
        ) : null}
      </div>
      <nav
        id="sidebar-navigation"
        aria-label="Main navigation"
        className="min-h-0 flex-1 overflow-y-auto px-1 py-4"
      >
        <ul className="grid gap-1">
          {navigationItems.map((item) => (
            <li key={item.path}>
              <NavigationLink item={item} collapsed={collapsed} />
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t">
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              to="/settings#data-management"
              className={cn(
                "my-2.5 flex min-h-11 items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-sidebar-accent",
                collapsed && "justify-center px-0",
              )}
            >
              <Smartphone size={18} className="shrink-0" aria-hidden="true" />
              <span
                className={cn(
                  "min-w-0 grow [overflow-wrap:anywhere]",
                  collapsed && "sr-only",
                )}
              >
                <strong className="block font-semibold text-foreground">
                  Guest
                </strong>
                <span className="block text-caption">On this device</span>
              </span>
              {collapsed ? null : (
                <ChevronRight
                  size={14}
                  className="shrink-0"
                  aria-hidden="true"
                />
              )}
            </Link>
          </TooltipTrigger>
          {collapsed ? (
            <TooltipContent side="right">Stored on this device</TooltipContent>
          ) : null}
        </Tooltip>
      </div>
    </aside>
  )
}

import { PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { navigation, workspaceLinks } from "@/app/navigation"
import { NavigationLink } from "@/app/navigation-links"
import { BrandMark } from "@/components/brand-mark"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { version } from "../../package.json"

type AppSidebarProps = {
  collapsed: boolean
  onToggle: () => void
}

export function AppSidebar({ collapsed, onToggle }: AppSidebarProps) {
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar"

  return (
    <aside className="app-sidebar" aria-label="Sidebar">
      <div
        className={cn(
          "flex h-16 shrink-0 items-center gap-2.5",
          collapsed ? "justify-center" : "px-2",
        )}
      >
        <BrandMark />
        <span
          translate="no"
          className={cn(
            "text-[22px] leading-none font-semibold tracking-[-0.04em]",
            collapsed && "sr-only",
          )}
        >
          subtrack<span className="text-primary">.</span>
        </span>
      </div>
      <nav
        id="sidebar-navigation"
        aria-label="Main navigation"
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-1 py-4"
      >
        <p
          className={cn(
            "px-3 pb-3 text-caption font-medium text-muted-foreground",
            collapsed && "sr-only",
          )}
        >
          Workspace
        </p>
        <ul className="grid gap-1">
          {workspaceLinks.map((item) => (
            <li key={item.path}>
              <NavigationLink item={item} collapsed={collapsed} />
            </li>
          ))}
        </ul>
        <ul className="mt-auto pt-6">
          <li>
            <NavigationLink item={navigation.settings} collapsed={collapsed} />
          </li>
        </ul>
      </nav>
      <Separator className="bg-sidebar-border" />
      <div
        className={cn(
          "flex shrink-0 items-center gap-2 px-1 py-3",
          collapsed ? "flex-col" : "justify-between pl-3",
        )}
      >
        <span className="text-caption text-muted-foreground tabular-nums">
          {collapsed ? "v" : "Version "}
          {version}
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={toggleLabel}
              aria-expanded={!collapsed}
              aria-controls="sidebar-navigation"
              onClick={onToggle}
              className="size-10 text-sidebar-foreground"
            >
              <Icon aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side={collapsed ? "right" : "top"}>
            {toggleLabel}
          </TooltipContent>
        </Tooltip>
      </div>
    </aside>
  )
}

import { Link, useMatch } from "react-router"
import type { NavigationItem } from "@/app/navigation"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

type NavigationLinkProps = {
  item: NavigationItem
  collapsed?: boolean
  mobile?: boolean
}

export function NavigationLink({
  item,
  collapsed = false,
  mobile = false,
}: NavigationLinkProps) {
  const { icon: Icon, path, title } = item
  const active = useMatch({ path, end: true }) !== null
  const link = (
    <Link
      to={path}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 items-center rounded-md font-medium text-sidebar-foreground hover:bg-sidebar-accent/60 active:bg-sidebar-accent motion-safe:transition-colors motion-safe:duration-(--duration-fast)",
        "aria-[current=page]:font-semibold aria-[current=page]:text-sidebar-accent-foreground",
        mobile
          ? "mobile-navigation-link"
          : "gap-3 px-3 text-sm aria-[current=page]:bg-sidebar-accent",
        collapsed && "justify-center px-0",
      )}
    >
      <span className={mobile ? "mobile-navigation-icon" : "shrink-0"}>
        <Icon
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className="shrink-0"
        />
      </span>
      <span
        className={collapsed ? "sr-only" : "min-w-0 [overflow-wrap:anywhere]"}
      >
        {title}
      </span>
      {collapsed && active ? (
        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
        />
      ) : null}
    </Link>
  )

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={10}>
          {title}
        </TooltipContent>
      </Tooltip>
    )
  }

  return link
}

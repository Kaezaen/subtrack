import { ChevronRight } from "lucide-react"
import { MobileNavigation } from "@/app/mobile-navigation"
import { ThemeSelector } from "@/app/theme-selector"
import { BrandMark } from "@/components/brand-mark"

export function AppHeader({ title }: { title: string }) {
  return (
    <header className="app-header sticky top-0 z-20 border-b bg-background">
      <div className="page-inset flex min-h-16 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <MobileNavigation />
          <BrandMark className="size-7 lg:hidden" />
          <span className="hidden text-muted-foreground lg:inline">
            Workspace
          </span>
          <ChevronRight
            size={14}
            aria-hidden="true"
            className="hidden shrink-0 text-muted-foreground lg:block"
          />
          <span className="truncate font-medium">{title}</span>
        </div>
        <ThemeSelector />
      </div>
    </header>
  )
}

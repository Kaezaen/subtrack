import { ThemeSelector } from "@/app/theme-selector"
import { BrandMark } from "@/components/brand-mark"

export function AppHeader({ mobile }: { mobile: boolean }) {
  return (
    <header className="app-header sticky top-0 z-20 bg-background">
      <div className="page-inset flex min-h-[3.3125rem] items-center justify-end gap-2">
        {mobile ? (
          <div className="mr-auto flex min-w-0 items-center gap-2">
            <BrandMark className="size-[28px] shrink-0" />
            <span
              translate="no"
              className="min-w-0 text-lg font-semibold tracking-[-0.04em] wrap-anywhere"
            >
              subtrack<span className="text-primary">.</span>
            </span>
          </div>
        ) : null}
        <ThemeSelector />
      </div>
    </header>
  )
}

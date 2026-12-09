import { Menu } from "lucide-react"
import { type MouseEvent, useEffect, useRef, useState } from "react"
import { navigation, workspaceLinks } from "@/app/navigation"
import { NavigationLink } from "@/app/navigation-links"
import { BrandMark } from "@/components/brand-mark"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

const desktopQuery = "(min-width: 64rem)"

export function MobileNavigation() {
  const [open, setOpen] = useState(false)
  const focusContent = useRef(false)

  useEffect(() => {
    if (!open) return

    const desktop = window.matchMedia?.(desktopQuery)
    function handleResize(event: MediaQueryListEvent) {
      if (event.matches) {
        focusContent.current = true
        setOpen(false)
      }
    }
    desktop?.addEventListener("change", handleResize)
    return () => desktop?.removeEventListener("change", handleResize)
  }, [open])

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return

    focusContent.current = true
    setOpen(false)
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open navigation"
          className="size-11 lg:hidden"
        >
          <Menu aria-hidden="true" className="size-5!" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="mobile-sheet bg-sidebar text-sidebar-foreground"
        onCloseAutoFocus={(event) => {
          if (focusContent.current) {
            event.preventDefault()
            document.getElementById("main-content")?.focus()
            focusContent.current = false
          }
        }}
      >
        <SheetHeader className="flex-row items-center gap-2.5 px-4 py-4">
          <BrandMark />
          <span
            aria-hidden="true"
            translate="no"
            className="text-[22px] leading-none font-semibold tracking-[-0.04em]"
          >
            subtrack<span className="text-primary">.</span>
          </span>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Choose a Subtrack page.
          </SheetDescription>
        </SheetHeader>
        <nav
          aria-label="Mobile navigation"
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
        >
          <p className="px-3 py-3 text-caption font-medium text-muted-foreground">
            Workspace
          </p>
          <ul className="grid gap-1">
            {workspaceLinks.map((item) => (
              <li key={item.path}>
                <NavigationLink item={item} onClick={navigate} />
              </li>
            ))}
            <li className="mt-3 border-t pt-3">
              <NavigationLink item={navigation.settings} onClick={navigate} />
            </li>
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  )
}

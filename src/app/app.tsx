import { NavLink, Outlet } from "react-router"
import { Separator } from "@/components/ui/separator"

type AppProps = {
  pages: readonly { path: string; title: string }[]
}

export function App({ pages }: AppProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6">
      <header className="flex flex-col gap-3 py-4">
        <p className="text-lg font-semibold">Subtrack</p>
        <nav aria-label="Main navigation" className="flex flex-wrap gap-1">
          {pages.map(({ path, title }) => (
            <NavLink
              key={path}
              to={path}
              end
              className="rounded-md px-3 py-2 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground aria-[current=page]:bg-muted aria-[current=page]:font-semibold"
            >
              {title}
            </NavLink>
          ))}
        </nav>
      </header>
      <Separator />
      <main className="py-8">
        <Outlet />
      </main>
    </div>
  )
}

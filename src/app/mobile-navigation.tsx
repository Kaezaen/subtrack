import { navigationItems } from "@/app/navigation"
import { NavigationLink } from "@/app/navigation-links"

export function MobileNavigation() {
  return (
    <nav aria-label="Mobile navigation" className="mobile-navigation">
      <ul className="grid grid-cols-[1fr_1.2fr_1fr_1fr_1fr]">
        {navigationItems.map((item) => (
          <li key={item.path} className="min-w-0">
            <NavigationLink item={item} mobile />
          </li>
        ))}
      </ul>
    </nav>
  )
}

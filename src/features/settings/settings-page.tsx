import { navigation } from "@/app/navigation"
import { ThemeRadioGroup } from "@/app/theme-selector"
import { PageHeader } from "@/components/page-header"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"

export function SettingsPage() {
  return (
    <>
      <PageHeader
        title={navigation.settings.title}
        description="Manage how Subtrack looks on this device."
      />
      <Card className="max-w-3xl [--card-spacing:var(--panel-spacing)]">
        <CardHeader>
          <h2 className="text-section-title font-semibold tracking-[-0.025em]">
            Appearance
          </h2>
          <CardDescription>
            Choose a theme or match your device settings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeRadioGroup />
        </CardContent>
      </Card>
      <p className="text-small text-muted-foreground">
        Currency preferences and data controls are planned for a later phase.
      </p>
    </>
  )
}

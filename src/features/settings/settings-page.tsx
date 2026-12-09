import { navigation } from "@/app/navigation"
import { ThemeRadioGroup } from "@/app/theme-selector"
import { PageHeader } from "@/components/page-header"
import { domainStore } from "@/state/browser-domain-store"
import type { DomainStore } from "@/state/domain-store"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import { version } from "../../../package.json"
import { CurrencySettings } from "./currency-settings"
import { DataManagement, DataReset } from "./data-management"
import {
  SettingsSectionHeading,
  SettingsSectionNavigation,
  settingsSections,
} from "./settings-sections"

export function SettingsPage({ store = domainStore }: { store?: DomainStore }) {
  return (
    <>
      <PageHeader
        title={navigation.settings.title}
        description="Manage appearance, billing preferences, and the data stored on this device."
      />
      <div className="grid min-w-0 gap-(--panel-gap) xl:grid-cols-[10rem_minmax(0,1fr)] xl:gap-6">
        <SettingsSectionNavigation />
        <div className="grid min-w-0 max-w-3xl gap-(--panel-gap)">
          <Card className="[--card-spacing:var(--panel-spacing)]">
            <CardHeader>
              <SettingsSectionHeading id={settingsSections.appearance.id}>
                Appearance
              </SettingsSectionHeading>
              <CardDescription>
                Choose a theme or match your device settings.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ThemeRadioGroup />
            </CardContent>
          </Card>
          <CurrencySettings store={store} />
          <DataManagement store={store} />
          <Card className="[--card-spacing:var(--panel-spacing)]">
            <CardHeader>
              <SettingsSectionHeading id={settingsSections.privacy.id}>
                Privacy and application information
              </SettingsSectionHeading>
              <CardDescription>Subtrack version {version}</CardDescription>
            </CardHeader>
            <CardContent className="grid max-w-prose gap-2 text-small text-muted-foreground">
              <p>
                Subscription records are stored in unencrypted local storage for
                this browser profile and site origin. Clearing site data may
                remove records, and private browsing may discard them when you
                close the session.
              </p>
              <p>
                JSON backups contain personal subscription information. Keep
                your backups somewhere private and use a backup to transfer
                records to another device. Records remain in your browser until
                you export them.
              </p>
              <p>
                Subtrack tracks scheduled payments and uses exchange rates you
                enter manually. Your service providers handle billing and
                subscription changes.
              </p>
            </CardContent>
          </Card>
          <DataReset store={store} />
        </div>
      </div>
    </>
  )
}

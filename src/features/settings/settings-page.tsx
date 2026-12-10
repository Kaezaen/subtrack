import { Archive, Info, Shield, Smartphone, Sun } from "lucide-react"
import { Link } from "react-router"
import { navigation } from "@/app/navigation"
import { useTheme } from "@/app/theme"
import { ThemeRadioGroup } from "@/app/theme-selector"
import { PageHeader } from "@/components/page-header"
import { domainStore } from "@/state/browser-domain-store"
import type { DomainStore } from "@/state/domain-store"
import { version } from "../../../package.json"
import { CurrencySettings } from "./currency-settings"
import { DataManagement, DataReset } from "./data-management"
import {
  SettingsDisclosure,
  SettingsGroup,
  settingsSections,
  useSettingsFragment,
} from "./settings-sections"

const themeLabels = {
  light: "Light theme",
  dark: "Dark theme",
  system: "Match system theme",
}

export function SettingsPage({ store = domainStore }: { store?: DomainStore }) {
  const { mode } = useTheme()
  useSettingsFragment()

  return (
    <>
      <PageHeader title={navigation.settings.title} />
      <div className="grid min-w-0 items-start gap-5 @min-[40rem]/page:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] @min-[40rem]/page:gap-x-7 @min-[40rem]/page:gap-y-6">
        <SettingsGroup title="Account">
          <SettingsDisclosure
            section={settingsSections.account}
            icon={Smartphone}
            summary="Your data is stored on this device."
          >
            <p className="text-small text-muted-foreground">
              Your subscriptions and billing preferences belong to this browser
              profile. You can export a backup to keep a copy or move them to
              another device.
            </p>
            <Link
              to={`#${settingsSections.dataManagement.id}`}
              className="flex min-h-11 w-fit items-center rounded-sm text-small font-medium text-accent-foreground underline underline-offset-4"
            >
              Open data management
            </Link>
          </SettingsDisclosure>
        </SettingsGroup>
        <SettingsGroup
          title="Preferences"
          className="@min-[40rem]/page:col-start-2 @min-[40rem]/page:row-span-2 @min-[40rem]/page:row-start-1"
        >
          <SettingsDisclosure
            section={settingsSections.appearance}
            icon={Sun}
            summary={themeLabels[mode]}
          >
            <ThemeRadioGroup />
          </SettingsDisclosure>
          <CurrencySettings store={store} />
        </SettingsGroup>
        <SettingsGroup
          title="Data & privacy"
          className="@min-[40rem]/page:col-start-1"
        >
          <SettingsDisclosure
            section={settingsSections.dataManagement}
            icon={Archive}
            summary="Export, restore and storage recovery"
          >
            <DataManagement store={store} />
          </SettingsDisclosure>
          <SettingsDisclosure
            section={settingsSections.privacy}
            icon={Shield}
            summary="Guest storage and exports"
          >
            <div className="grid max-w-prose gap-2 text-small text-muted-foreground">
              <p>
                Subscription records are stored in unencrypted local storage for
                this browser profile and site origin. Clearing site data may
                remove records, and private browsing may discard them when you
                close the session.
              </p>
              <p>
                JSON backups contain personal subscription information. Keep
                your backups somewhere private. Records remain in your browser
                until you export them.
              </p>
            </div>
          </SettingsDisclosure>
        </SettingsGroup>
        <SettingsGroup title="About" className="@min-[40rem]/page:col-start-1">
          <SettingsDisclosure
            section={settingsSections.about}
            icon={Info}
            summary={`Version ${version}`}
          >
            <div className="grid max-w-prose gap-2 text-small text-muted-foreground">
              <p className="font-medium">
                Know what you pay. Control what you spend.
              </p>
              <p>
                Subtrack tracks scheduled payments and uses exchange rates you
                enter manually. Your service providers handle billing and
                subscription changes.
              </p>
            </div>
          </SettingsDisclosure>
        </SettingsGroup>
        <SettingsGroup title="Reset" id={settingsSections.reset.id}>
          <DataReset store={store} />
        </SettingsGroup>
      </div>
    </>
  )
}

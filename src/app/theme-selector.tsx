import { Check, ChevronDown, Monitor, Moon, Sun } from "lucide-react"
import { type ThemeMode, useTheme } from "@/app/theme"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

const modes = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const satisfies readonly {
  value: ThemeMode
  label: string
  icon: typeof Sun
}[]

export function ThemeSelector() {
  const { mode, setMode } = useTheme()
  const current = modes.find(({ value }) => value === mode) ?? modes[2]
  const Icon = current.icon

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="min-h-11 gap-2 border-input bg-card px-2.5 lg:min-h-9 lg:px-3"
          aria-label={"Theme, " + current.label}
        >
          <Icon aria-hidden="true" data-icon="inline-start" />
          {current.label}
          <ChevronDown
            aria-hidden="true"
            className="text-muted-foreground"
            data-icon="inline-end"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="min-w-36 border border-border"
      >
        <DropdownMenuRadioGroup
          value={mode}
          onValueChange={(value) => {
            const option = modes.find((choice) => choice.value === value)
            if (option) setMode(option.value)
          }}
        >
          {modes.map(({ value, label, icon: OptionIcon }) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              className="min-h-11 gap-2 pr-8 lg:min-h-9"
            >
              <OptionIcon aria-hidden="true" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ThemeRadioGroup() {
  const { mode, setMode } = useTheme()

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Theme</legend>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {modes.map(({ value, label, icon: Icon }) => (
          <label key={value} className="min-w-0 cursor-pointer">
            <input
              type="radio"
              className="peer sr-only"
              name="appearance-theme"
              value={value}
              checked={mode === value}
              onChange={() => setMode(value)}
            />
            <span className="relative flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-2 py-3 text-sm font-medium hover:bg-muted peer-checked:border-primary peer-checked:bg-accent peer-checked:text-accent-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ring sm:min-h-16 sm:flex-row sm:gap-2">
              <Icon size={18} aria-hidden="true" className="shrink-0" />
              {label}
              {mode === value ? (
                <Check
                  size={13}
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 text-primary"
                />
              ) : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

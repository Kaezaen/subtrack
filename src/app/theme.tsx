import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useState,
} from "react"
import * as z from "zod/mini"
import {
  readAppearancePreference,
  saveAppearancePreference,
} from "@/lib/appearance-storage"

const themeModeSchema = z.enum(["light", "dark", "system"])
export type ThemeMode = z.infer<typeof themeModeSchema>

const themeKey = "subtrack:theme"
const systemThemeQuery = "(prefers-color-scheme: dark)"
const themeColors = { light: "#F9F8F6", dark: "#141715" }

type ThemeState = {
  mode: ThemeMode
  setMode: (mode: ThemeMode) => void
}

const ThemeContext = createContext<ThemeState | null>(null)

function readThemeMode(): ThemeMode {
  return (
    themeModeSchema.safeParse(readAppearancePreference(themeKey)).data ??
    "system"
  )
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setPreference] = useState(readThemeMode)

  useLayoutEffect(() => {
    const systemTheme = window.matchMedia?.(systemThemeQuery)
    const applyTheme = () => {
      const dark =
        mode === "dark" || (mode === "system" && systemTheme?.matches === true)
      document.documentElement.classList.toggle("dark", dark)
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", themeColors[dark ? "dark" : "light"])
    }

    applyTheme()
    if (mode === "system" && systemTheme) {
      systemTheme.addEventListener("change", applyTheme)
      return () => systemTheme.removeEventListener("change", applyTheme)
    }
  }, [mode])

  function setMode(next: ThemeMode) {
    setPreference(next)
    saveAppearancePreference(themeKey, next)
  }

  return <ThemeContext value={{ mode, setMode }}>{children}</ThemeContext>
}

export function useTheme() {
  const theme = useContext(ThemeContext)
  if (!theme) {
    throw new Error("Theme controls require ThemeProvider.")
  }
  return theme
}

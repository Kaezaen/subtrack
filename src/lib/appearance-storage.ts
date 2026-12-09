export function readAppearancePreference(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function saveAppearancePreference(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // The current session keeps its appearance when storage is blocked.
  }
}

import {
  type Category,
  type DomainSnapshot,
  schemaVersion,
} from "@/domain/schemas"

export const defaultCategories: readonly Readonly<Category>[] = [
  {
    id: "entertainment",
    name: "Entertainment",
    color: "#8B5367",
    icon: "film",
  },
  { id: "music", name: "Music", color: "#496491", icon: "music" },
  {
    id: "productivity",
    name: "Productivity",
    color: "#426C59",
    icon: "briefcase",
  },
  { id: "ai-tools", name: "AI Tools", color: "#71547B", icon: "sparkles" },
  { id: "development", name: "Development", color: "#356A73", icon: "code" },
  {
    id: "infrastructure",
    name: "Infrastructure",
    color: "#5E6A6D",
    icon: "server",
  },
  {
    id: "education",
    name: "Education",
    color: "#8B5E3C",
    icon: "graduation-cap",
  },
  { id: "gaming", name: "Gaming", color: "#A35241", icon: "gamepad-2" },
  { id: "lifestyle", name: "Lifestyle", color: "#617343", icon: "heart" },
  { id: "other", name: "Other", color: "#6B6259", icon: "shapes" },
]

export function createDefaultSnapshot(): DomainSnapshot {
  return {
    schemaVersion,
    subscriptions: [],
    categories: defaultCategories.map((category) => ({ ...category })),
    settings: { baseCurrency: "IDR", exchangeRates: {} },
  }
}

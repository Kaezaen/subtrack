import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "./database.types"

type PublicEnvironment = {
  VITE_SUPABASE_URL?: unknown
  VITE_SUPABASE_PUBLISHABLE_KEY?: unknown
}

type ConnectedClientResult =
  | { ok: true; client: SupabaseClient<Database> }
  | {
      ok: false
      code:
        | "unavailable_configuration"
        | "invalid_configuration"
        | "client_unavailable"
    }

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"])

function readPublicOrigin(input: string): string | null {
  if (/\s/u.test(input)) return null

  try {
    const url = new URL(input)
    const usesSafeTransport =
      url.protocol === "https:" ||
      (url.protocol === "http:" && loopbackHosts.has(url.hostname))

    if (
      !usesSafeTransport ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return null
    }

    return url.origin
  } catch {
    return null
  }
}

export async function createConnectedClient(
  env: PublicEnvironment = {
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env
      .VITE_SUPABASE_PUBLISHABLE_KEY,
  },
): Promise<ConnectedClientResult> {
  const rawUrl = env.VITE_SUPABASE_URL
  const rawKey = env.VITE_SUPABASE_PUBLISHABLE_KEY
  const url = typeof rawUrl === "string" ? rawUrl.trim() : rawUrl
  const key = typeof rawKey === "string" ? rawKey.trim() : rawKey

  if ((url === undefined || url === "") && (key === undefined || key === "")) {
    return { ok: false, code: "unavailable_configuration" }
  }

  if (
    typeof url !== "string" ||
    typeof key !== "string" ||
    !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
  ) {
    return { ok: false, code: "invalid_configuration" }
  }

  const origin = readPublicOrigin(url)
  if (!origin) return { ok: false, code: "invalid_configuration" }

  try {
    const { createClient } = await import("@supabase/supabase-js")
    const client = createClient<Database>(origin, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
    return { ok: true, client }
  } catch {
    return { ok: false, code: "client_unavailable" }
  }
}

import { afterEach, describe, expect, it, vi } from "vitest"
import { createConnectedClient } from "@/infrastructure/supabase/client"

const localUrl = "http://127.0.0.1:54321"
const publishableKey = "sb_publishable_unit-test-public-key"

afterEach(() => vi.unstubAllGlobals())

describe("Connected client configuration", () => {
  it("reports unavailable configuration when the public settings are blank", async () => {
    const fetch = vi.fn()
    vi.stubGlobal("fetch", fetch)

    await expect(createConnectedClient({})).resolves.toEqual({
      ok: false,
      code: "unavailable_configuration",
    })
    await expect(
      createConnectedClient({
        VITE_SUPABASE_URL: " ",
        VITE_SUPABASE_PUBLISHABLE_KEY: "",
      }),
    ).resolves.toEqual({
      ok: false,
      code: "unavailable_configuration",
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    { VITE_SUPABASE_URL: localUrl },
    { VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey },
    {
      VITE_SUPABASE_URL: localUrl,
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_secret_unit-test-non-public-key",
    },
    {
      VITE_SUPABASE_URL: "http://backend.example.test",
      VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    },
    {
      VITE_SUPABASE_URL: "https://person@example.test",
      VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    },
    {
      VITE_SUPABASE_URL: "https://example.test/api?token=example",
      VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    },
  ])("rejects incomplete or non-public configuration %#", async (env) => {
    await expect(createConnectedClient(env)).resolves.toEqual({
      ok: false,
      code: "invalid_configuration",
    })
  })

  it("creates a local client without starting Auth or network activity", async () => {
    const fetch = vi.fn()
    vi.stubGlobal("fetch", fetch)
    const result = await createConnectedClient({
      VITE_SUPABASE_URL: localUrl,
      VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error("Expected valid Connected configuration")

    const { data } = await result.client.auth.getSession()

    expect(data.session).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })
})

import { createClient, type Session } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"
import { createDefaultSnapshot } from "@/domain/defaults"
import type { Database } from "@/infrastructure/supabase/database.types"
import { createWorkspaceAdapter } from "@/infrastructure/supabase/workspace"

const owner = "c0000000-0000-4000-8000-000000000001"
const otherOwner = "c0000000-0000-4000-8000-000000000002"
const subscriptionId = "b0000000-0000-4000-8000-000000000001"
const publicKey = "sb_publishable_unit-test-public-key"
const syntheticAccessToken = "synthetic-user-session"

const subscription = {
  id: subscriptionId,
  name: "Synthetic subscription",
  amountMinor: "9007199254740991",
  currency: "JPY",
  billingFrequency: "monthly",
  firstBillingDate: "2028-02-29",
  categoryId: "other",
  status: "active",
  createdAt: "2026-12-10T08:00:00+07:00",
  updatedAt: "2026-12-10T08:00:00.123+07:00",
}

function reply() {
  return {
    ok: true,
    userId: owner,
    workspaceRevision: 5,
    subscriptionRevisions: { [subscriptionId]: 2 },
    snapshot: {
      ...createDefaultSnapshot(),
      settings: {
        baseCurrency: "IDR",
        exchangeRates: { JPY: "123456789012.123456789012" },
      },
      subscriptions: [subscription],
    },
  }
}

function session(userId: string): Session {
  return {
    access_token: syntheticAccessToken,
    refresh_token: "synthetic-refresh-token",
    expires_in: 3600,
    token_type: "bearer",
    user: {
      id: userId,
      aud: "authenticated",
      created_at: "2026-12-10T01:00:00.000Z",
      app_metadata: {},
      user_metadata: {},
    },
  }
}

let clientNumber = 0

function harness(response: unknown, status = 200, account = owner) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () =>
    Response.json(response, { status }),
  )
  const client = createClient<Database>("http://127.0.0.1:54321", publicKey, {
    auth: {
      storageKey: "subtrack-workspace-unit-" + clientNumber++,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
    global: { fetch },
  })
  vi.spyOn(client.auth, "getSession").mockResolvedValue({
    data: { session: session(account) },
    error: null,
  })
  return { client, fetch }
}

describe("Connected workspace adapter", () => {
  it("preserves the exact value of decimal minor units throughout the safe range", async () => {
    const mask = BigInt(Number.MAX_SAFE_INTEGER)
    let sample = 1n
    for (let index = 0; index < 32; index++) {
      sample = (sample * 6_364_136_223_846_793_005n + 1n) & mask
      const response = reply()
      response.snapshot.subscriptions = [
        { ...subscription, amountMinor: sample.toString() },
      ]
      const { client } = harness(response)
      const snapshot = await createWorkspaceAdapter(
        client,
        owner,
      ).readSnapshot()
      expect(snapshot.ok).toBe(true)
      if (snapshot.ok)
        expect(BigInt(snapshot.snapshot.subscriptions[0].amountMinor)).toBe(
          sample,
        )
    }
  })

  it("maps an account-scoped API snapshot to exact schema-1 domain data", async () => {
    const response = reply()
    const { client, fetch } = harness(response)
    const workspace = createWorkspaceAdapter(client, owner)

    expect(await workspace.readSnapshot()).toEqual({
      ...response,
      snapshot: {
        ...response.snapshot,
        subscriptions: [
          {
            ...subscription,
            amountMinor: 9_007_199_254_740_991,
            createdAt: "2026-12-10T01:00:00.000Z",
            updatedAt: "2026-12-10T01:00:00.123Z",
          },
        ],
      },
    })
    const [url, options] = fetch.mock.calls[0]
    expect(String(url)).toMatch(/\/rest\/v1\/rpc\/read_workspace_snapshot$/)
    expect(new Headers(options?.headers).get("Authorization")).toBe(
      "Bearer " + syntheticAccessToken,
    )
  })

  it("rejects a response belonging to another workspace", async () => {
    const { client } = harness({ ...reply(), userId: otherOwner })

    await expect(
      createWorkspaceAdapter(client, owner).readSnapshot(),
    ).resolves.toEqual({
      ok: false,
      code: "forbidden",
    })
  })

  it.each([
    { amountMinor: "9007199254740992" },
    { amountMinor: "1e2" },
    { amountMinor: 100 },
    { updatedAt: "2026-12-10T08:00:00.123456+07:00" },
    { firstBillingDate: "2027-02-29" },
  ])("rejects invalid transport values %#", async (patch) => {
    const response = reply()
    const { client } = harness({
      ...response,
      snapshot: {
        ...response.snapshot,
        subscriptions: [{ ...subscription, ...patch }],
      },
    })

    await expect(
      createWorkspaceAdapter(client, owner).readSnapshot(),
    ).resolves.toEqual({
      ok: false,
      code: "invalid_response",
    })
  })

  it("rejects a snapshot whose row revisions do not match the subscription IDs", async () => {
    const { client } = harness({ ...reply(), subscriptionRevisions: {} })

    await expect(
      createWorkspaceAdapter(client, owner).readSnapshot(),
    ).resolves.toEqual({
      ok: false,
      code: "invalid_response",
    })
  })

  it("sends a stable ID and exact amount with the caller's workspace revision", async () => {
    const result = {
      ok: true,
      workspaceRevision: 6,
      subscriptionId,
      subscriptionRevision: 6,
    }
    const { client, fetch } = harness(result)
    const input = {
      name: "Synthetic subscription",
      amountMinor: 9_007_199_254_740_991,
      currency: "JPY",
      billingFrequency: "monthly",
      firstBillingDate: "2028-02-29",
      categoryId: "other",
    }

    expect(
      await createWorkspaceAdapter(client, owner).createSubscription(
        subscriptionId,
        5,
        input,
      ),
    ).toEqual(result)
    const [url, options] = fetch.mock.calls[0]
    expect(String(url)).toMatch(/\/rest\/v1\/rpc\/create_subscription$/)
    expect(JSON.parse(String(options?.body))).toEqual({
      p_id: subscriptionId,
      p_expected_workspace_revision: 5,
      p_input: { ...input, amountMinor: "9007199254740991" },
    })
  })

  it("distinguishes revision conflicts from connection failures", async () => {
    const conflict = {
      ok: false,
      code: "conflict",
      workspaceRevision: 6,
      subscriptionRevision: 3,
    }
    const conflicted = harness(conflict)
    const unavailable = harness({ detail: "private upstream information" }, 503)

    await expect(
      createWorkspaceAdapter(conflicted.client, owner).updateSubscription(
        subscriptionId,
        2,
        { notes: null },
      ),
    ).resolves.toEqual(conflict)
    await expect(
      createWorkspaceAdapter(unavailable.client, owner).initialize(),
    ).resolves.toEqual({ ok: false, code: "connectivity" })
    expect(unavailable.fetch).toHaveBeenCalledTimes(1)
  })

  it("rejects a subscription receipt without the requested ID and row revision", async () => {
    for (const response of [
      { ok: true, workspaceRevision: 6, subscriptionRevision: 6 },
      { ok: true, workspaceRevision: 6, subscriptionId },
    ]) {
      const { client } = harness(response)
      await expect(
        createWorkspaceAdapter(client, owner).updateSubscription(
          subscriptionId,
          2,
          { notes: null },
        ),
      ).resolves.toEqual({ ok: false, code: "invalid_response" })
    }
  })

  it("rejects a pending write after the intended account changes", async () => {
    const { client, fetch } = harness(
      { ok: true, workspaceRevision: 6 },
      200,
      otherOwner,
    )

    await expect(
      createWorkspaceAdapter(client, owner).deleteSubscription(
        subscriptionId,
        1,
      ),
    ).resolves.toEqual({ ok: false, code: "forbidden" })
    expect(fetch).not.toHaveBeenCalled()
  })

  it("pins the validated session if the SDK sees a new account before sending", async () => {
    const { client, fetch } = harness(
      { ok: true, workspaceRevision: 6 },
      200,
      otherOwner,
    )
    vi.mocked(client.auth.getSession)
      .mockResolvedValue({
        data: {
          session: {
            ...session(otherOwner),
            access_token: "replacement-session",
          },
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { session: session(owner) },
        error: null,
      })

    await expect(
      createWorkspaceAdapter(client, owner).updateSettings(5, {
        weekStart: "monday",
      }),
    ).resolves.toEqual({ ok: true, workspaceRevision: 6 })
    const [, options] = fetch.mock.calls[0]
    expect(new Headers(options?.headers).get("Authorization")).toBe(
      "Bearer " + syntheticAccessToken,
    )
  })

  it("cancels stale workspace operations before using the network", async () => {
    const { client, fetch } = harness(reply())
    const controller = new AbortController()
    const workspace = createWorkspaceAdapter(client, owner, controller.signal)
    controller.abort()

    await expect(workspace.readSnapshot()).resolves.toEqual({
      ok: false,
      code: "cancelled",
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it("validates outgoing payloads with the shared domain schema", async () => {
    const { client, fetch } = harness({ ok: true, workspaceRevision: 6 })
    const workspace = createWorkspaceAdapter(client, owner)
    const invalid = { ok: false, code: "validation" }
    await expect(
      workspace.updateSubscription(subscriptionId, 2, {
        amountMinor: Number.MAX_SAFE_INTEGER + 1,
      }),
    ).resolves.toEqual(invalid)
    await expect(
      workspace.setExchangeRate(5, "JPY", "1.9999999999999"),
    ).resolves.toEqual(invalid)
    expect(fetch).not.toHaveBeenCalled()
  })
})

import { randomUUID } from "node:crypto"
import { fileURLToPath } from "node:url"
import { createClient } from "@supabase/supabase-js"
import { createServer } from "vite"
import { readLocalEndpoints } from "./local-database.mjs"

const root = fileURLToPath(new URL("../", import.meta.url))
const maximumMinorUnits = "9007199254740991"
const exactRate = "999999999999.123456789012"
const recordId = randomUUID()
const secondRecordId = randomUUID()
const otherAccountOnlyId = randomUUID()
const subscriptionInput = {
  name: "Synthetic renewal",
  amountMinor: maximumMinorUnits,
  currency: "JPY",
  billingFrequency: "yearly",
  firstBillingDate: "2024-02-29",
  categoryId: "other",
}

function check(condition, message) {
  if (!condition) throw new Error(message)
}

function localClient(origin, key) {
  return createClient(origin, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch(input, init) {
        const url = new URL(input instanceof Request ? input.url : input)
        check(
          url.origin === origin,
          "The test client attempted an off-origin request.",
        )
        const timeout = AbortSignal.timeout(15000)
        return fetch(input, {
          ...init,
          redirect: "error",
          signal: init?.signal
            ? AbortSignal.any([init.signal, timeout])
            : timeout,
        })
      },
    },
  })
}

function result(response, operation) {
  const code = response.error?.code
  const status = response.status ?? response.error?.status
  const diagnostic = [
    typeof code === "string" && /^[A-Za-z0-9_-]{1,30}$/.test(code) ? code : "",
    Number.isInteger(status) ? status : "",
  ]
    .filter(Boolean)
    .join(" ")
  check(
    !response.error,
    `${operation} failed${diagnostic ? ` (${diagnostic})` : ""}.`,
  )
  return response.data
}

function success(response, operation) {
  const data = result(response, operation)
  check(data?.ok === true, `${operation} did not report success.`)
  return data
}

function rejection(response, code, operation) {
  const data = result(response, operation)
  check(
    data?.ok === false && data.code === code,
    `${operation} did not return ${code}.`,
  )
  return data
}

function denied(response, operation) {
  check(
    response.error?.code === "42501",
    `${operation} did not deny permission.`,
  )
}

async function provision(origin, publishableKey, admin, testUsers) {
  const email = `subtrack-phase13-${randomUUID()}@example.test`
  const password = randomUUID()
  const user = result(
    await admin.auth.admin.createUser({ email, password, email_confirm: true }),
    "Local synthetic account creation",
  ).user
  if (user?.id) testUsers.add(user.id)
  check(user?.id, "Local Auth did not return the synthetic account ID.")

  const client = localClient(origin, publishableKey)
  const signedIn = result(
    await client.auth.signInWithPassword({ email, password }),
    "Local password sign-in",
  )
  check(
    signedIn.session?.access_token && signedIn.user?.id === user.id,
    "Local Auth did not return the expected signed-in account.",
  )
  return { client, id: user.id }
}

async function runCases(origin, publishableKey, admin, testUsers) {
  const frontendOrigin = "http://127.0.0.1:5173"
  const preflight = await fetch(
    origin + "/rest/v1/rpc/read_workspace_snapshot",
    {
      method: "OPTIONS",
      headers: {
        Origin: frontendOrigin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "apikey,authorization,content-type",
      },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    },
  )
  check(
    preflight.ok &&
      preflight.headers.get("access-control-allow-origin") === frontendOrigin &&
      preflight.headers
        .get("access-control-allow-headers")
        ?.toLowerCase()
        .includes("authorization"),
    "The local Vite origin must be able to preflight authenticated API requests.",
  )
  console.log("PASS The loopback Vite origin can preflight API requests")

  const anon = localClient(origin, publishableKey)
  const a = await provision(origin, publishableKey, admin, testUsers)
  const b = await provision(origin, publishableKey, admin, testUsers)
  const idArgs = { p_id: recordId, p_expected_row_revision: 1 }
  const workspaceArgs = { p_expected_workspace_revision: 0 }
  const createArgs = {
    ...workspaceArgs,
    p_id: recordId,
    p_input: subscriptionInput,
  }
  const rateArgs = { p_source_currency: "EUR", p_rate: exactRate }
  const snapshots = (account) => account.client.rpc("read_workspace_snapshot")
  const accountTables = [
    "workspaces",
    "settings",
    "categories",
    "subscriptions",
    "exchange_rates",
  ]

  for (const table of accountTables) {
    denied(
      await anon.from(table).select("user_id").limit(1),
      `Anonymous read of ${table}`,
    )
  }
  for (const [name, args] of [
    ["initialize_workspace", {}],
    ["read_workspace_snapshot", {}],
    ["create_subscription", createArgs],
    ["update_subscription", { ...idArgs, p_input: { name: "Synthetic edit" } }],
    ["delete_subscription", idArgs],
    ["change_subscription_status", { ...idArgs, p_status: "paused" }],
    ["update_settings", { ...workspaceArgs, p_input: { weekStart: "monday" } }],
    ["set_exchange_rate", { ...workspaceArgs, ...rateArgs }],
    ["remove_exchange_rate", { ...workspaceArgs, p_source_currency: "EUR" }],
  ]) {
    denied(await anon.rpc(name, args), `Anonymous execution of ${name}`)
  }
  console.log(
    "PASS Anonymous clients cannot read account tables or execute workspace RPCs",
  )

  const ready = await Promise.all([
    a.client.rpc("initialize_workspace"),
    a.client.rpc("initialize_workspace"),
    b.client.rpc("initialize_workspace"),
  ])
  for (const response of ready) {
    check(
      success(response, "Initialize workspace").workspaceRevision === 0,
      "Initialization must be idempotent and begin at revision zero.",
    )
  }
  check(
    success(await snapshots(a), "First account snapshot").snapshot.settings
      .baseCurrency === "IDR",
    "A fresh workspace must default to IDR.",
  )
  check(
    success(await snapshots(b), "Second account snapshot").snapshot.categories
      .length === 10,
    "Each account must receive its own category defaults.",
  )
  console.log(
    "PASS Two real local Auth accounts initialize separate workspaces idempotently",
  )

  const created = success(
    await a.client.rpc("create_subscription", createArgs),
    "Create subscription",
  )
  check(
    created.workspaceRevision === 1 &&
      created.subscriptionId === recordId &&
      created.subscriptionRevision === 1,
    "The create receipt must identify the server-owned row and revisions.",
  )
  rejection(
    await b.client.rpc("update_subscription", {
      ...idArgs,
      p_input: { name: "Synthetic edit" },
    }),
    "not_found",
    "Second account editing the first account's ID",
  )
  const simultaneousId = success(
    await b.client.rpc("create_subscription", {
      ...createArgs,
      p_input: {
        ...subscriptionInput,
        name: "Second account renewal",
        amountMinor: "725",
      },
    }),
    "Second account create with the same portable ID",
  )
  check(
    simultaneousId.subscriptionId === recordId,
    "Subscription IDs must be account-scoped.",
  )
  const secondWorkspace = success(
    await b.client.rpc("create_subscription", {
      ...createArgs,
      p_id: otherAccountOnlyId,
      p_expected_workspace_revision: simultaneousId.workspaceRevision,
    }),
    "Create a separate subscription in the second account",
  )
  rejection(
    await a.client.rpc("delete_subscription", {
      p_id: otherAccountOnlyId,
      p_expected_row_revision: 1,
    }),
    "not_found",
    "First account deleting the second account's ID",
  )
  success(
    await b.client.rpc("set_exchange_rate", {
      p_expected_workspace_revision: secondWorkspace.workspaceRevision,
      p_source_currency: "EUR",
      p_rate: "1.20",
    }),
    "Set the second account's exchange rate",
  )

  for (const [owner, other] of [
    [a, b],
    [b, a],
  ]) {
    for (const table of accountTables) {
      const own = result(
        await owner.client.from(table).select("user_id"),
        `Own read of ${table}`,
      )
      check(
        (table === "exchange_rates" || own.length > 0) &&
          own.every((row) => row.user_id === owner.id),
        `The authenticated read of ${table} must expose only the current account.`,
      )
      const foreign = result(
        await owner.client
          .from(table)
          .select("user_id")
          .eq("user_id", other.id),
        `Cross-account query of ${table}`,
      )
      check(
        foreign.length === 0,
        `The cross-account query of ${table} must be empty.`,
      )
    }
  }
  const internalReceipt = await a.client
    .schema("subtrack_private")
    .from("import_receipts")
    .select("request_id")
    .limit(1)
  check(
    internalReceipt.error?.code === "PGRST106",
    "The local Data API must not expose the private receipt schema.",
  )
  console.log(
    "PASS Authenticated reads and writes are account-scoped, including reused subscription IDs",
  )

  for (const response of [
    await a.client.from("subscriptions").insert({
      user_id: a.id,
      id: secondRecordId,
      name: "Direct write",
      amount_minor: 10,
      currency: "JPY",
      billing_frequency: "monthly",
      first_billing_date: "2025-01-31",
      category_id: "other",
      status: "active",
    }),
    await a.client
      .from("subscriptions")
      .update({ name: "Direct edit" })
      .eq("id", recordId),
    await a.client.from("subscriptions").delete().eq("id", recordId),
  ]) {
    denied(response, "Direct subscription write by its owner")
  }
  for (const input of [
    { ...subscriptionInput, amountMinor: "9007199254740992" },
    { ...subscriptionInput, amountMinor: "-1" },
    { ...subscriptionInput, currency: "XXX" },
    { ...subscriptionInput, firstBillingDate: "2026-02-29" },
    { ...subscriptionInput, websiteUrl: "ftp://example.test/renewal" },
    { ...subscriptionInput, user_id: b.id },
  ]) {
    rejection(
      await a.client.rpc("create_subscription", {
        p_id: secondRecordId,
        p_expected_workspace_revision: 1,
        p_input: input,
      }),
      "validation",
      "Invalid create",
    )
  }
  check(
    success(await snapshots(a), "Snapshot after rejected writes")
      .workspaceRevision === 1,
    "A rejected write must preserve the workspace revision.",
  )
  rejection(
    await a.client.rpc("update_subscription", {
      ...idArgs,
      p_input: { currency: "USD" },
    }),
    "validation",
    "Currency precision change without a replacement amount",
  )
  console.log(
    "PASS Rejected direct writes, disallowed payloads, and owner fields leave the workspace unchanged",
  )

  rejection(
    await a.client.rpc("set_exchange_rate", {
      p_expected_workspace_revision: 1,
      ...rateArgs,
      p_rate: "1.0000000000001",
    }),
    "validation",
    "Over-precision rate",
  )
  const savedRate = success(
    await a.client.rpc("set_exchange_rate", {
      p_expected_workspace_revision: 1,
      ...rateArgs,
    }),
    "Set exact exchange rate",
  )
  check(
    savedRate.workspaceRevision === 2,
    "Saving a rate must advance the workspace revision.",
  )
  const raw = success(await snapshots(a), "Exact snapshot")
  check(
    raw.userId === a.id &&
      raw.snapshot.schemaVersion === 1 &&
      raw.snapshot.settings.exchangeRates.EUR === exactRate &&
      raw.snapshot.subscriptions[0]?.amountMinor === maximumMinorUnits &&
      raw.snapshot.subscriptions[0]?.firstBillingDate === "2024-02-29" &&
      raw.subscriptionRevisions[recordId] === 1,
    "The Data API must preserve integer transport, decimal rate, leap date, and revisions.",
  )
  const directRate = result(
    await a.client
      .from("exchange_rates")
      .select("rate")
      .eq("source_currency", "EUR")
      .single(),
    "Exact direct rate read",
  )
  check(
    directRate.rate === exactRate,
    "Rate table and RPC reads must return exact decimal strings.",
  )
  const foreignRate = result(
    await b.client.from("exchange_rates").select("rate").eq("user_id", a.id),
    "Second account query of the first account's rate",
  )
  check(
    foreignRate.length === 0,
    "Exchange rates must be isolated even when both accounts use the same currencies.",
  )
  console.log(
    "PASS PostgREST returns exact decimal strings, safe integer amounts, and date-only anchors",
  )

  const loader = await createServer({
    root,
    configFile: false,
    appType: "custom",
    resolve: {
      alias: { "@": fileURLToPath(new URL("../src/", import.meta.url)) },
    },
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  })
  try {
    const { createWorkspaceAdapter } = await loader.ssrLoadModule(
      "/src/infrastructure/supabase/workspace.ts",
    )
    const mapped = await createWorkspaceAdapter(a.client, a.id).readSnapshot()
    const record = mapped.snapshot?.subscriptions[0]
    check(
      mapped.ok === true &&
        record?.amountMinor === Number.MAX_SAFE_INTEGER &&
        record?.firstBillingDate === "2024-02-29" &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(
          record.createdAt,
        ) &&
        mapped.snapshot.settings.exchangeRates.EUR === exactRate,
      "The typed adapter must map the real API payload to the portable domain representation.",
    )
    const mismatched = await createWorkspaceAdapter(
      a.client,
      b.id,
    ).readSnapshot()
    check(
      !mismatched.ok && mismatched.code === "forbidden",
      "The adapter must reject an account that differs from the signed-in session.",
    )
  } finally {
    await loader.close()
  }
  console.log(
    "PASS The typed adapter validates and maps a real account-bound API response",
  )

  const contenders = await Promise.all([
    a.client.rpc("update_subscription", {
      ...idArgs,
      p_input: { notes: "First edit" },
    }),
    a.client.rpc("update_subscription", {
      ...idArgs,
      p_input: { notes: "Second edit" },
    }),
  ])
  const outcomes = contenders.map((response) =>
    result(response, "Concurrent edit"),
  )
  check(
    outcomes.filter(
      (receipt) => receipt?.ok && receipt.subscriptionRevision === 3,
    ).length === 1 &&
      outcomes.filter((receipt) => !receipt?.ok && receipt?.code === "conflict")
        .length === 1,
    "Concurrent edits to one revision must yield exactly one success and one conflict.",
  )
  rejection(
    await a.client.rpc("update_settings", {
      p_expected_workspace_revision: 2,
      p_input: { weekStart: "monday" },
    }),
    "conflict",
    "Stale workspace settings update",
  )
  const paused = success(
    await a.client.rpc("change_subscription_status", {
      p_id: recordId,
      p_expected_row_revision: 3,
      p_status: "paused",
    }),
    "Pause subscription",
  )
  check(
    paused.subscriptionRevision === 4 && paused.workspaceRevision === 4,
    "Status changes must advance both revisions.",
  )
  console.log(
    "PASS Concurrent row edits and stale workspace updates report revision conflicts",
  )

  const updated = success(
    await a.client.rpc("update_settings", {
      p_expected_workspace_revision: 4,
      p_input: { baseCurrency: "USD", weekStart: "monday" },
    }),
    "Change base currency",
  )
  const current = success(
    await snapshots(a),
    "Snapshot after base currency change",
  )
  check(
    current.workspaceRevision === updated.workspaceRevision &&
      current.snapshot.settings.baseCurrency === "USD" &&
      current.snapshot.settings.weekStart === "monday" &&
      Object.keys(current.snapshot.settings.exchangeRates).length === 0 &&
      current.snapshot.subscriptions[0]?.currency === "JPY" &&
      current.snapshot.subscriptions[0]?.amountMinor === maximumMinorUnits,
    "A base change removes old rates atomically and preserves the subscription's original amount.",
  )
  const rateBeforeRemoval = success(
    await a.client.rpc("set_exchange_rate", {
      p_expected_workspace_revision: updated.workspaceRevision,
      ...rateArgs,
    }),
    "Add replacement rate",
  )
  success(
    await a.client.rpc("remove_exchange_rate", {
      p_expected_workspace_revision: rateBeforeRemoval.workspaceRevision,
      p_source_currency: "EUR",
    }),
    "Remove exchange rate",
  )
  success(
    await a.client.rpc("delete_subscription", {
      p_id: recordId,
      p_expected_row_revision: paused.subscriptionRevision,
    }),
    "Delete owned subscription",
  )
  const currentA = success(await snapshots(a), "Snapshot after owned delete")
  check(
    currentA.snapshot.subscriptions.length === 0 &&
      Object.keys(currentA.snapshot.settings.exchangeRates).length === 0,
    "An authorized delete and rate removal must be present in the next consistent snapshot.",
  )
  const currentB = success(
    await snapshots(b),
    "Other account after owned delete",
  )
  check(
    currentB.snapshot.subscriptions.find(({ id }) => id === recordId)?.name ===
      "Second account renewal",
    "An owned delete must leave another account's matching portable ID intact.",
  )
  console.log(
    "PASS Settings and rate changes, status changes, and owned deletion preserve other accounts",
  )

  const replacement = success(
    await a.client.rpc("create_subscription", {
      ...createArgs,
      p_expected_workspace_revision: currentA.workspaceRevision,
    }),
    "Create a new row with the deleted portable ID",
  )
  check(
    replacement.subscriptionRevision > paused.subscriptionRevision &&
      replacement.subscriptionRevision === replacement.workspaceRevision,
    "A replacement must get a new revision from the workspace sequence.",
  )
  rejection(
    await a.client.rpc("update_subscription", {
      p_id: recordId,
      p_expected_row_revision: paused.subscriptionRevision,
      p_input: { name: "An earlier edit" },
    }),
    "conflict",
    "Stale edit after portable ID reuse",
  )
  console.log(
    "PASS A reused subscription ID cannot inherit a deleted row's revision",
  )

  result(
    await admin.auth.admin.deleteUser(a.id),
    "Delete first synthetic Auth account",
  )
  testUsers.delete(a.id)
  const expiredOwner = await snapshots(a)
  check(
    [401, 403].includes(expiredOwner.status) ||
      (!expiredOwner.error && expiredOwner.data?.ok === false),
    "A token from the deleted test account must no longer read a workspace.",
  )
  check(
    success(
      await snapshots(b),
      "Other account after Auth deletion",
    ).snapshot.subscriptions.some(({ id }) => id === recordId),
    "Deleting one Auth identity must not affect another account.",
  )
  console.log(
    "PASS Deleting a synthetic Auth identity invalidates its workspace access",
  )
}

const testUsers = new Set()
let admin
try {
  const { origin, publishableKey, secretKey } = readLocalEndpoints()
  admin = localClient(origin, secretKey)
  await runCases(origin, publishableKey, admin, testUsers)
} catch (error) {
  const message =
    error instanceof Error
      ? error.message
      : "Unexpected API integration failure."
  const safe = message
    .replace(/sb_(?:publishable|secret)_[\w-]+/g, "[redacted]")
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[redacted]")
  console.error(safe)
  process.exitCode = 1
} finally {
  for (const id of testUsers) {
    try {
      const response = await admin.auth.admin.deleteUser(id)
      check(!response.error, "Could not clean up a synthetic account.")
    } catch {
      console.error("Could not clean up a synthetic local account.")
      process.exitCode = 1
    }
  }
}

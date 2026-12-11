import type { SupabaseClient } from "@supabase/supabase-js"
import * as z from "zod/mini"
import {
  amountMinorSchema,
  applicationPreferencesUpdateSchema,
  currencyCodeSchema,
  exchangeRateSchema,
  persistedDomainSchema,
  type SubscriptionCreateInput,
  type SubscriptionUpdateInput,
  subscriptionCreateSchema,
  subscriptionSchema,
  subscriptionStatusSchema,
  subscriptionUpdateSchema,
} from "@/domain/schemas"
import type { Database, Json } from "./database.types"

const revision = z.int().check(z.nonnegative())
const rowRevision = z.int().check(z.positive())
const uuid = z.uuid().check(z.toLowerCase())
const canonicalUuid = z
  .uuid()
  .check(z.refine((value) => value === value.toLowerCase()))

const serverFailureSchema = z.strictObject({
  ok: z.literal(false),
  code: z.enum(["conflict", "not_found", "forbidden", "validation"]),
  workspaceRevision: z.optional(revision),
  subscriptionRevision: z.optional(rowRevision),
})

const mutationSuccessSchema = z.strictObject({
  ok: z.literal(true),
  workspaceRevision: revision,
  subscriptionId: z.optional(canonicalUuid),
  subscriptionRevision: z.optional(rowRevision),
})

type WorkspaceFailure =
  | z.infer<typeof serverFailureSchema>
  | { ok: false; code: "connectivity" | "invalid_response" | "cancelled" }

const apiAmountSchema = z.pipe(
  z.string().check(
    z.regex(/^(0|[1-9]\d{0,15})$/),
    z.refine(
      (value) => value.length < 16 || value <= String(Number.MAX_SAFE_INTEGER),
    ),
  ),
  z.pipe(z.transform(Number), amountMinorSchema),
)

const apiTimestampSchema = z.pipe(
  z.iso
    .datetime({ offset: true })
    .check(
      z.refine(
        (value) =>
          !/\.\d{4,}/.test(value) && Number.isFinite(Date.parse(value)),
      ),
    ),
  z.transform((value: string) => new Date(value).toISOString()),
)

const apiSnapshotSchema = z.strictObject({
  ok: z.literal(true),
  userId: canonicalUuid,
  workspaceRevision: revision,
  subscriptionRevisions: z.record(canonicalUuid, rowRevision),
  snapshot: z.strictObject({
    ...persistedDomainSchema.shape,
    subscriptions: z.array(
      z.strictObject({
        ...subscriptionSchema.shape,
        amountMinor: apiAmountSchema,
        createdAt: apiTimestampSchema,
        updatedAt: apiTimestampSchema,
      }),
    ),
  }),
})

type SnapshotResult = z.infer<typeof apiSnapshotSchema> | WorkspaceFailure
type MutationResult = z.infer<typeof mutationSuccessSchema> | WorkspaceFailure
type Functions = Database["public"]["Functions"]

function invalidInput(): WorkspaceFailure {
  return { ok: false, code: "validation" }
}

function invalidResponse(): WorkspaceFailure {
  return { ok: false, code: "invalid_response" }
}

function encodeSubscription(
  input: SubscriptionCreateInput | SubscriptionUpdateInput,
): Json {
  const { amountMinor, ...fields } = input
  return amountMinor === undefined
    ? fields
    : { ...fields, amountMinor: String(amountMinor) }
}

function subscriptionTarget(id: string, expectedRowRevision: number) {
  const parsed = uuid.safeParse(id)
  return parsed.success && rowRevision.safeParse(expectedRowRevision).success
    ? { p_id: parsed.data, p_expected_row_revision: expectedRowRevision }
    : null
}

function requestFailure(status: number): WorkspaceFailure {
  if (status === 401 || status === 403) return { ok: false, code: "forbidden" }
  if (!status || status === 429 || status >= 500)
    return { ok: false, code: "connectivity" }

  return invalidResponse()
}

export function createWorkspaceAdapter(
  client: SupabaseClient<Database>,
  expectedUserId: string,
  signal?: AbortSignal,
) {
  const expectedUser = uuid.safeParse(expectedUserId)

  async function request<Name extends keyof Functions & string>(
    name: Name,
    args?: Functions[Name]["Args"],
  ): Promise<{ ok: true; data: unknown } | WorkspaceFailure> {
    if (signal?.aborted) return { ok: false, code: "cancelled" }
    if (!expectedUser.success) return { ok: false, code: "forbidden" }

    try {
      const { data, error } = await client.auth.getSession()
      if (signal?.aborted) return { ok: false, code: "cancelled" }
      if (error) return requestFailure(error.status ?? 0)
      if (data.session?.user.id.toLowerCase() !== expectedUser.data)
        return { ok: false, code: "forbidden" }

      // Pin the matching session so a later account switch cannot redirect a write.
      const query = client
        .rpc(name, args)
        .setHeader("Authorization", "Bearer " + data.session.access_token)
        .retry(false)
      if (signal) query.abortSignal(signal)

      const response = await query
      if (signal?.aborted) return { ok: false, code: "cancelled" }
      if (response.error) return requestFailure(response.status)

      const failure = serverFailureSchema.safeParse(response.data)
      return failure.success ? failure.data : { ok: true, data: response.data }
    } catch {
      return { ok: false, code: signal?.aborted ? "cancelled" : "connectivity" }
    }
  }

  async function readSnapshot(): Promise<SnapshotResult> {
    const result = await request("read_workspace_snapshot")
    if (!result.ok) return result

    const payload = apiSnapshotSchema.safeParse(result.data)
    if (!payload.success) return invalidResponse()
    if (payload.data.userId !== expectedUser.data)
      return { ok: false, code: "forbidden" }

    const snapshot = persistedDomainSchema.safeParse(payload.data.snapshot)
    if (!snapshot.success) return invalidResponse()

    const revisions = payload.data.subscriptionRevisions
    if (
      Object.keys(revisions).length !== snapshot.data.subscriptions.length ||
      snapshot.data.subscriptions.some(
        ({ id }) =>
          !Object.hasOwn(revisions, id) ||
          (revisions[id] ?? 0) > payload.data.workspaceRevision,
      )
    ) {
      return invalidResponse()
    }

    return { ...payload.data, snapshot: snapshot.data }
  }

  async function mutate<Name extends keyof Functions & string>(
    name: Name,
    args?: Functions[Name]["Args"],
    expectedSubscriptionId?: string,
  ): Promise<MutationResult> {
    const result = await request(name, args)
    if (!result.ok) return result

    const parsed = mutationSuccessSchema.safeParse(result.data)
    if (!parsed.success) return invalidResponse()
    const metadata = parsed.data
    const expectedRowRevision =
      expectedSubscriptionId && name !== "delete_subscription"
        ? metadata.workspaceRevision
        : undefined
    if (
      metadata.subscriptionId !== expectedSubscriptionId ||
      metadata.subscriptionRevision !== expectedRowRevision ||
      expectedRowRevision === 0
    )
      return invalidResponse()

    return metadata
  }

  return {
    initialize: () => mutate("initialize_workspace"),
    readSnapshot,
    async createSubscription(
      id: string,
      expectedWorkspaceRevision: number,
      input: unknown,
    ) {
      const parsedId = uuid.safeParse(id)
      const parsedInput = subscriptionCreateSchema.safeParse(input)
      if (
        !parsedId.success ||
        !parsedInput.success ||
        !revision.safeParse(expectedWorkspaceRevision).success
      ) {
        return invalidInput()
      }

      return mutate(
        "create_subscription",
        {
          p_id: parsedId.data,
          p_expected_workspace_revision: expectedWorkspaceRevision,
          p_input: encodeSubscription(parsedInput.data),
        },
        parsedId.data,
      )
    },
    async updateSubscription(
      id: string,
      expectedRowRevision: number,
      input: unknown,
    ) {
      const target = subscriptionTarget(id, expectedRowRevision)
      const parsedInput = subscriptionUpdateSchema.safeParse(input)
      if (!target || !parsedInput.success) return invalidInput()

      return mutate(
        "update_subscription",
        { ...target, p_input: encodeSubscription(parsedInput.data) },
        target.p_id,
      )
    },
    async deleteSubscription(id: string, expectedRowRevision: number) {
      const target = subscriptionTarget(id, expectedRowRevision)
      if (!target) return invalidInput()

      return mutate("delete_subscription", target, target.p_id)
    },
    async changeSubscriptionStatus(
      id: string,
      expectedRowRevision: number,
      status: unknown,
    ) {
      const target = subscriptionTarget(id, expectedRowRevision)
      const parsedStatus = subscriptionStatusSchema.safeParse(status)
      if (!target || !parsedStatus.success) return invalidInput()

      return mutate(
        "change_subscription_status",
        { ...target, p_status: parsedStatus.data },
        target.p_id,
      )
    },
    async updateSettings(expectedWorkspaceRevision: number, input: unknown) {
      const parsedInput = applicationPreferencesUpdateSchema.safeParse(input)
      if (
        !parsedInput.success ||
        !revision.safeParse(expectedWorkspaceRevision).success
      ) {
        return invalidInput()
      }

      return mutate("update_settings", {
        p_expected_workspace_revision: expectedWorkspaceRevision,
        p_input: parsedInput.data,
      })
    },
    async setExchangeRate(
      expectedWorkspaceRevision: number,
      sourceCurrency: unknown,
      rate: unknown,
    ) {
      const parsedCurrency = currencyCodeSchema.safeParse(sourceCurrency)
      const parsedRate = exchangeRateSchema.safeParse(rate)
      if (
        !parsedCurrency.success ||
        !parsedRate.success ||
        !revision.safeParse(expectedWorkspaceRevision).success
      ) {
        return invalidInput()
      }

      return mutate("set_exchange_rate", {
        p_expected_workspace_revision: expectedWorkspaceRevision,
        p_source_currency: parsedCurrency.data,
        p_rate: parsedRate.data,
      })
    },
    async removeExchangeRate(
      expectedWorkspaceRevision: number,
      sourceCurrency: unknown,
    ) {
      const parsedCurrency = currencyCodeSchema.safeParse(sourceCurrency)
      if (
        !parsedCurrency.success ||
        !revision.safeParse(expectedWorkspaceRevision).success
      ) {
        return invalidInput()
      }

      return mutate("remove_exchange_rate", {
        p_expected_workspace_revision: expectedWorkspaceRevision,
        p_source_currency: parsedCurrency.data,
      })
    },
  }
}

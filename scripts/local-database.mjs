import { spawnSync } from "node:child_process"
import { createHmac, randomBytes } from "node:crypto"
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { dirname, resolve } from "node:path"
import { setTimeout } from "node:timers/promises"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../", import.meta.url))
const project = "subtrack-phase13"
const localEnv = resolve(root, "supabase/.env.local")
const gatewayConfig = resolve(root, "supabase/.temp/subtrack-gateway.json")
const database = "127.0.0.1:54322"
const api = "http://127.0.0.1:54321"
const cli = resolve(root, "node_modules/supabase/dist/supabase.js")
const types = resolve(root, "src/infrastructure/supabase/database.types.ts")
const composeOptions = [
  "compose",
  "--project-name",
  project,
  "--file",
  "supabase/docker-compose.local.yml",
  "--env-file",
  localEnv,
]

function run(executable, args, input, extraEnv) {
  const env = { ...process.env }
  delete env.POSTGRES_PASSWORD
  delete env.LOCAL_JWT_SECRET
  delete env.DOCKER_HOST
  delete env.DOCKER_CONTEXT
  Object.assign(env, extraEnv)
  const result = spawnSync(executable, args, {
    cwd: root,
    env,
    input,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 8 * 1024 * 1024,
    timeout: 300000,
  })
  if (result.status !== 0) {
    const detail = [result.stderr, result.stdout, result.error?.code]
      .filter(Boolean)
      .join("\n")
      .replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, "[local database URL]")
      .replace(
        /\b(?:sb_(?:secret|publishable)_[\w-]+|eyJ[\w.-]+|[a-f0-9]{64})\b/g,
        "[redacted]",
      )
      .trim()
    throw new Error(detail || executable + " failed.")
  }
  return result.stdout
}

function docker(...args) {
  return runDocker(args)
}

function runDocker(args, input, extraEnv) {
  return run("docker", ["--host", localEngine(), ...args], input, extraEnv)
}

function compose(...args) {
  return docker(...composeOptions, ...args)
}

function localEngine() {
  const context = process.env.DOCKER_CONTEXT
  const endpoint =
    context || !process.env.DOCKER_HOST
      ? run("docker", [
          "context",
          "inspect",
          "--format",
          "{{.Endpoints.docker.Host}}",
          ...(context ? [context] : []),
        ]).trim()
      : process.env.DOCKER_HOST
  if (!/^(?:npipe:\/{4}\.\/pipe\/[\w.-]+$|unix:\/{3}[^/])/.test(endpoint))
    throw new Error("Use a local Docker engine for the Subtrack database.")
  return endpoint
}

function verifyExistingProject() {
  const ids = docker(
    "ps",
    "--all",
    "--filter",
    "label=com.docker.compose.project=" + project,
    "--format",
    "{{.ID}}",
  )
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
  const localPath = (path) =>
    process.platform === "win32" ? resolve(path).toLowerCase() : resolve(path)
  for (const id of ids) {
    if (!/^[0-9a-f]{12,64}$/.test(id))
      throw new Error("Could not verify a Subtrack container ID.")
    const directory = docker(
      "inspect",
      "--format",
      '{{index .Config.Labels "com.docker.compose.project.working_dir"}}',
      id,
    ).trim()
    if (
      !directory ||
      localPath(directory) !== localPath(resolve(root, "supabase"))
    )
      throw new Error(
        "A different directory owns the local Docker project name.",
      )
  }
}

function credentials(create = false) {
  if (create && !existsSync(localEnv)) {
    const token = () => randomBytes(32).toString("hex")
    writeFileSync(
      localEnv,
      [
        "POSTGRES_PASSWORD=" + token(),
        "LOCAL_JWT_SECRET=" + token(),
        "PUBLISHABLE_KEY=sb_publishable_" + token(),
        "SECRET_KEY=sb_secret_" + token(),
        "",
      ].join("\n"),
      { flag: "wx", mode: 0o600 },
    )
  }
  const values = Object.fromEntries(
    readFileSync(localEnv, "utf8")
      .trim()
      .split(/\r?\n/)
      .map((line) => line.split("=")),
  )
  if (
    !/^[0-9a-f]{64}$/.test(values.POSTGRES_PASSWORD) ||
    !/^[0-9a-f]{64}$/.test(values.LOCAL_JWT_SECRET) ||
    !/^sb_publishable_[0-9a-f]{64}$/.test(values.PUBLISHABLE_KEY) ||
    !/^sb_secret_[0-9a-f]{64}$/.test(values.SECRET_KEY)
  )
    throw new Error("The local stack credentials file is invalid.")
  return values
}

function requireLoopbackServices(services) {
  verifyExistingProject()
  for (const [service, internalPort, hostPort] of services) {
    const id = compose("ps", "--quiet", service).trim()
    if (!/^[0-9a-f]{12,64}$/.test(id))
      throw new Error("The local " + service + " service is unavailable.")
    const ports = JSON.parse(
      docker("inspect", "--format", "{{json .NetworkSettings.Ports}}", id),
    )
    const bindings = Object.values(ports ?? {}).flatMap((value) => value ?? [])
    if (
      bindings.some((binding) => binding.HostIp !== "127.0.0.1") ||
      !ports?.[internalPort]?.some((binding) => binding.HostPort === hostPort)
    )
      throw new Error("Unexpected local port bindings for " + service + ".")
  }
}

const dbBinding = ["db", "5432/tcp", "54322"]
const apiBinding = ["gateway", "8000/tcp", "54321"]

export function readLocalEndpoints() {
  requireLoopbackServices([dbBinding, apiBinding])
  const config = credentials()
  return {
    origin: api,
    publishableKey: config.PUBLISHABLE_KEY,
    secretKey: config.SECRET_KEY,
  }
}

function localDatabaseUrl() {
  return (
    "postgresql://postgres:" +
    credentials().POSTGRES_PASSWORD +
    "@" +
    database +
    "/postgres"
  )
}

function supabase(args) {
  return run(process.execPath, [cli, "--workdir", root, ...args])
}

function configureGateway(config) {
  const jwt = (role) => {
    const encode = (value) =>
      Buffer.from(JSON.stringify(value)).toString("base64url")
    const body =
      encode({ alg: "HS256", typ: "JWT" }) +
      "." +
      encode({ role, iss: "supabase" })
    return (
      body +
      "." +
      createHmac("sha256", config.LOCAL_JWT_SECRET)
        .update(body)
        .digest("base64url")
    )
  }
  // Translate only the two local API keys. User access tokens go to Auth and
  // PostgREST unchanged and are validated by those services.
  const authorize = [
    'if kong.request.get_method() == "OPTIONS" then return end',
    'local key = kong.request.get_header("apikey")',
    'local bearer = kong.request.get_header("authorization")',
    "local upstream",
    'if key == "' +
      config.PUBLISHABLE_KEY +
      '" then upstream = "' +
      jwt("anon") +
      '"',
    'elseif key == "' +
      config.SECRET_KEY +
      '" then upstream = "' +
      jwt("service_role") +
      '"',
    'else return kong.response.exit(401, { message = "Invalid API key" }) end',
    'if not bearer or bearer == "Bearer " .. key then',
    '  kong.service.request.set_header("Authorization", "Bearer " .. upstream)',
    "end",
    'kong.service.request.clear_header("apikey")',
  ].join("\n")
  mkdirSync(dirname(gatewayConfig), { recursive: true })
  writeFileSync(
    gatewayConfig,
    JSON.stringify({
      _format_version: "1.1",
      services: [
        {
          name: "auth",
          url: "http://auth:9999",
          routes: [{ name: "auth-v1", paths: ["/auth/v1"], strip_path: true }],
        },
        {
          name: "rest",
          url: "http://rest:3000",
          routes: [{ name: "rest-v1", paths: ["/rest/v1"], strip_path: true }],
        },
      ],
      plugins: [
        { name: "pre-function", config: { access: [authorize] } },
        {
          name: "cors",
          config: {
            origins: ["http://127.0.0.1:5173", "http://localhost:5173"],
            methods: [
              "GET",
              "POST",
              "PATCH",
              "DELETE",
              "PUT",
              "HEAD",
              "OPTIONS",
            ],
            headers: [
              "authorization",
              "apikey",
              "content-type",
              "x-client-info",
              "prefer",
              "range",
              "accept-profile",
              "content-profile",
              "x-supabase-api-version",
            ],
            exposed_headers: ["content-range"],
            max_age: 600,
          },
        },
      ],
    }),
    { mode: 0o600 },
  )
}

async function start() {
  verifyExistingProject()
  const config = credentials(true)
  configureGateway(config)
  compose("up", "--detach", "--wait", "db")
  requireLoopbackServices([dbBinding])
  runDocker(
    [
      ...composeOptions,
      "exec",
      "-T",
      "db",
      "psql",
      "-X",
      "-q",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "supabase_admin",
      "-d",
      "postgres",
    ],
    [
      "\\getenv local_password POSTGRES_PASSWORD",
      "alter role authenticator password :'local_password';",
      "alter role supabase_auth_admin password :'local_password';",
      "",
    ].join("\n"),
  )
  compose("up", "--detach", "--wait", "gateway")
  requireLoopbackServices([dbBinding, apiBinding])
  for (let attempt = 0; attempt < 30; attempt++) {
    const ready = await fetch(api + "/auth/v1/health", {
      headers: { apikey: config.PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(2000),
    }).then(
      (response) => response.ok,
      () => false,
    )
    if (ready) {
      process.stdout.write(
        supabase([
          "migration",
          "up",
          "--remote=" + localDatabaseUrl(),
          "--yes",
        ]),
      )
      compose(
        "exec",
        "-T",
        "db",
        "psql",
        "-U",
        "postgres",
        "-d",
        "postgres",
        "-X",
        "-v",
        "ON_ERROR_STOP=1",
        "-c",
        "notify pgrst, 'reload schema'",
      )
      console.log("Subtrack Auth and Data API: " + api)
      console.log("Subtrack PostgreSQL: " + database)
      return
    }
    await setTimeout(1000)
  }
  throw new Error("The local Auth gateway did not become ready.")
}

async function execute(command, extra) {
  localEngine()
  if (command === "start") return start()
  if (command === "stop") {
    verifyExistingProject()
    compose("down")
    return
  }
  if (command === "reset") {
    if (extra !== "--confirm-local")
      throw new Error(
        "Pass --confirm-local to reset this isolated Subtrack database.",
      )
    requireLoopbackServices([dbBinding, apiBinding])
    const projectLabel = docker(
      "volume",
      "inspect",
      project + "_local-data",
      "--format",
      '{{index .Labels "com.docker.compose.project"}}',
    ).trim()
    if (projectLabel !== project)
      throw new Error("The database volume is outside the Subtrack project.")
    compose("down", "--volumes")
    return start()
  }

  requireLoopbackServices([dbBinding])
  if (command === "test") {
    const directory = resolve(root, "supabase/tests/database")
    const tests = readdirSync(directory)
      .filter((name) => name.endsWith(".sql"))
      .sort()
    process.stdout.write(
      runDocker(
        [
          "run",
          "--rm",
          "--network",
          project + "_default",
          "--mount",
          "type=bind,source=" + directory + ",target=/tests,readonly",
          "--env",
          "PGHOST=db",
          "--env",
          "PGPORT=5432",
          "--env",
          "PGUSER=postgres",
          "--env",
          "PGDATABASE=postgres",
          "--env",
          "PGPASSWORD",
          "public.ecr.aws/supabase/pg_prove:3.36",
          "pg_prove",
          ...tests.map((name) => "/tests/" + name),
        ],
        undefined,
        { PGPASSWORD: credentials().POSTGRES_PASSWORD },
      ),
    )
    return
  }
  if (command === "lint") {
    process.stdout.write(
      supabase([
        "db",
        "lint",
        "--schema",
        "public,subtrack_private",
        "--level",
        "warning",
        "--fail-on",
        "warning",
        "--remote=" + localDatabaseUrl(),
      ]),
    )
    return
  }
  if (command === "advisors") {
    process.stdout.write(
      supabase([
        "db",
        "advisors",
        "--type",
        "security",
        "--level",
        "warn",
        "--remote=" + localDatabaseUrl(),
      ]),
    )
    return
  }
  if (command !== "types" && command !== "types:check")
    throw new Error("Unknown database command.")
  const schema = supabase([
    "gen",
    "types",
    "--lang",
    "typescript",
    "--schema",
    "public",
    "--remote=" + localDatabaseUrl(),
  ])
  if (!schema.includes("export type Database"))
    throw new Error("Supabase returned no TypeScript schema.")
  const formatted = run(
    process.execPath,
    [
      resolve(root, "node_modules/prettier/bin/prettier.cjs"),
      "--stdin-filepath",
      types,
    ],
    schema,
  )
  if (command === "types:check") {
    if (readFileSync(types, "utf8") !== formatted)
      throw new Error("Generated Supabase types are stale.")
    console.log("Generated types match the local database.")
  } else {
    mkdirSync(dirname(types), { recursive: true })
    writeFileSync(types, formatted)
    console.log("Generated Supabase database types.")
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  execute(process.argv[2], process.argv[3]).catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}

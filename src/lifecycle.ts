import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { HermesClient } from "./hermesClient.js";

interface BuildEnvInput {
  cwd: string;
  apiKey: string;
  port: number;
  bindHost: string;
}

export interface CwdPolicyInput {
  requestedCwd: string;
  bridgeOwned: boolean;
  ownedCwd?: string;
  health?: unknown;
}

export interface EnsureHermesApiOptions {
  cwd: string;
  apiKey: string;
  apiBaseUrl: string;
  bindHost: string;
  port: number;
  autoStart: boolean;
}

export interface EnsureHermesApiResult {
  client: HermesClient;
  apiBaseUrl: string;
  bridgeOwned: boolean;
  ownedCwd?: string;
  health?: unknown;
}

let bridgeOwnedProcess: ChildProcess | undefined;
let bridgeOwnedCwd: string | undefined;

export function buildHermesGatewayEnv(input: BuildEnvInput): NodeJS.ProcessEnv {
  return {
    ...process.env,
    API_SERVER_ENABLED: "true",
    API_SERVER_HOST: input.bindHost,
    API_SERVER_KEY: input.apiKey,
    API_SERVER_PORT: String(input.port),
    TERMINAL_CWD: input.cwd,
    HERMES_ACCEPT_HOOKS: "1",
    HERMES_KANBAN_DISPATCH_IN_GATEWAY: "false"
  };
}

export function ensureCwdPolicy(input: CwdPolicyInput): void {
  if (input.bridgeOwned) {
    if (input.ownedCwd && samePath(input.ownedCwd, input.requestedCwd)) {
      return;
    }
    throw new Error(`Hermes gateway is bridge-owned, but cwd does not match requested cwd. requested=${input.requestedCwd} owned=${input.ownedCwd || "<unknown>"}`);
  }

  const reported = extractReportedCwd(input.health);
  if (reported && samePath(reported, input.requestedCwd)) {
    return;
  }

  throw new Error(
    `Hermes API is already running and was not started by this bridge, but its cwd cannot be verified as ${input.requestedCwd}. ` +
      "Stop the existing Hermes gateway, run with HERMES_BRIDGE_AUTO_START=true, or start Hermes with TERMINAL_CWD set to the requested cwd."
  );
}

export async function ensureHermesApi(options: EnsureHermesApiOptions): Promise<EnsureHermesApiResult> {
  const client = new HermesClient({ baseUrl: options.apiBaseUrl, apiKey: options.apiKey });
  const health = await client.health(true);

  if (health.ok) {
    const bridgeOwned = Boolean(bridgeOwnedProcess && bridgeOwnedCwd);
    ensureCwdPolicy({
      requestedCwd: options.cwd,
      bridgeOwned,
      ownedCwd: bridgeOwnedCwd,
      health: health.data
    });
    return {
      client,
      apiBaseUrl: client.baseUrl,
      bridgeOwned,
      ownedCwd: bridgeOwnedCwd,
      health: health.data
    };
  }

  if (!options.autoStart) {
    throw new Error(
      `Hermes API is not reachable at ${client.baseUrl}, and bridge-owned gateway auto-start is disabled. ` +
        "Start Hermes API yourself, or set HERMES_BRIDGE_AUTO_START=true after confirming that `hermes gateway run` may also start configured messaging and cron jobs."
    );
  }

  assertAutoStartCompatible(options.apiBaseUrl, options.bindHost);
  startHermesGateway({ cwd: options.cwd, apiKey: options.apiKey, port: options.port, bindHost: options.bindHost });
  await waitForHealth(client);

  return {
    client,
    apiBaseUrl: client.baseUrl,
    bridgeOwned: true,
    ownedCwd: bridgeOwnedCwd,
    health: (await client.health(true)).data
  };
}

export function assertAutoStartCompatible(apiBaseUrl: string, bindHost: string): void {
  let host: string;
  try {
    host = new URL(apiBaseUrl).hostname;
  } catch {
    throw new Error(`HERMES_API_BASE_URL is not a valid URL: ${apiBaseUrl}`);
  }

  if (normalizeHost(host) !== normalizeHost(bindHost)) {
    throw new Error(
      `HERMES_API_BASE_URL host (${host}) does not match auto-start bind host (${bindHost}). ` +
        "Set HERMES_BRIDGE_AUTO_START=false for an existing remote Hermes API, or align HERMES_API_BIND_HOST and HERMES_API_BASE_URL."
    );
  }
}

function startHermesGateway(input: BuildEnvInput): void {
  if (bridgeOwnedProcess && bridgeOwnedCwd && samePath(bridgeOwnedCwd, input.cwd)) {
    return;
  }

  const command = process.platform === "win32" ? "cmd.exe" : "hermes";
  const args = process.platform === "win32" ? ["/d", "/s", "/c", "hermes gateway run -q --accept-hooks"] : ["gateway", "run", "-q", "--accept-hooks"];
  const child = spawn(command, args, {
    cwd: input.cwd,
    env: buildHermesGatewayEnv(input),
    detached: true,
    stdio: "ignore",
    windowsHide: true
  });
  child.unref();
  bridgeOwnedProcess = child;
  bridgeOwnedCwd = input.cwd;
}

async function waitForHealth(client: HermesClient): Promise<void> {
  const deadline = Date.now() + 60_000;
  let lastError = "";

  while (Date.now() < deadline) {
    const health = await client.health();
    if (health.ok) {
      return;
    }
    lastError = health.error || "not ready";
    await delay(500);
  }

  throw new Error(`Timed out waiting for Hermes API at ${client.baseUrl}: ${lastError}`);
}

function extractReportedCwd(health: unknown): string | undefined {
  if (!health || typeof health !== "object") {
    return undefined;
  }
  const record = health as Record<string, unknown>;
  const direct = record.cwd || record.working_directory;
  if (typeof direct === "string") {
    return direct;
  }
  const runtime = record.runtime;
  if (runtime && typeof runtime === "object") {
    const runtimeRecord = runtime as Record<string, unknown>;
    if (typeof runtimeRecord.cwd === "string") {
      return runtimeRecord.cwd;
    }
  }
  return undefined;
}

function samePath(a: string, b: string): boolean {
  return normalizePath(a) === normalizePath(b);
}

function normalizePath(value: string): string {
  return path.resolve(value).replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
}

function normalizeHost(value: string): string {
  return value.replace(/^\[/, "").replace(/\]$/, "").toLowerCase();
}

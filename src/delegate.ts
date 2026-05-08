import { loadBridgeConfig } from "./config.js";
import { ensureHermesApi } from "./lifecycle.js";
import type { DelegateInput, DelegateResult, EventsSummary, HermesRunStatus, RunStatus, StartRunInput } from "./types.js";

const TERMINAL_STATUSES = new Set(["completed", "failed", "cancelled"]);

export async function startHermesRun(input: StartRunInput) {
  const config = await loadBridgeConfig();
  const lifecycle = await ensureHermesApi({ ...config, cwd: input.cwd });
  const run = await lifecycle.client.startRun(input);
  return {
    ...run,
    diagnostics: {
      apiBaseUrl: lifecycle.apiBaseUrl,
      bindHost: config.bindHost,
      cwd: input.cwd,
      cwdVerified: true,
      bridgeOwnedGateway: lifecycle.bridgeOwned,
      health: lifecycle.health
    }
  };
}

export async function delegateToHermes(input: DelegateInput): Promise<DelegateResult> {
  const config = await loadBridgeConfig();
  const lifecycle = await ensureHermesApi({ ...config, cwd: input.cwd });
  const run = await lifecycle.client.startRun(input);
  const startedAt = Date.now();

  let eventsSummary: EventsSummary = {
    events: [],
    eventCounts: {},
    textPreview: ""
  };
  let status: HermesRunStatus | undefined;

  if (input.includeEvents) {
    try {
      eventsSummary = await lifecycle.client.collectEvents(run.runId, {
        timeoutMs: input.timeoutMs,
        maxEvents: 500
      });
    } catch (error) {
      if (!isAbortLike(error)) {
        throw error;
      }
    }
  }

  while (Date.now() - startedAt < input.timeoutMs) {
    status = await lifecycle.client.getRun(run.runId);
    if (TERMINAL_STATUSES.has(String(status.status))) {
      break;
    }
    await sleep(1_000);
  }

  if (!status || !TERMINAL_STATUSES.has(String(status.status))) {
    await lifecycle.client.stopRun(run.runId);
    status = {
      run_id: run.runId,
      status: "timeout",
      output: "",
      error: `Timed out after ${input.timeoutMs}ms`
    };
  }

  const terminal = eventsSummary.terminalEvent;
  const output =
    stringOrUndefined(status.output) ||
    stringOrUndefined(terminal?.output) ||
    eventsSummary.textPreview ||
    "";

  return {
    runId: run.runId,
    status: status.status as RunStatus,
    output,
    usage: status.usage || terminal?.usage,
    eventsSummary,
    diagnostics: {
      apiBaseUrl: lifecycle.apiBaseUrl,
      bindHost: config.bindHost,
      cwd: input.cwd,
      cwdVerified: true,
      bridgeOwnedGateway: lifecycle.bridgeOwned,
      hermesCommand: "hermes gateway run -q --accept-hooks",
      health: lifecycle.health
    }
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isAbortLike(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || /abort|timeout/i.test(error.message));
}

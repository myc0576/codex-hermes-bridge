import { loadBridgeConfig } from "./config.js";
import { ensureHermesApi } from "./lifecycle.js";
const TERMINAL_STATUSES = new Set(["completed", "failed", "cancelled"]);
export async function startHermesRun(input) {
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
export async function delegateToHermes(input) {
    const config = await loadBridgeConfig();
    const lifecycle = await ensureHermesApi({ ...config, cwd: input.cwd });
    const run = await lifecycle.client.startRun(input);
    const startedAt = Date.now();
    let eventsSummary = {
        events: [],
        eventCounts: {},
        textPreview: ""
    };
    let status;
    if (input.includeEvents) {
        try {
            eventsSummary = await lifecycle.client.collectEvents(run.runId, {
                timeoutMs: input.timeoutMs,
                maxEvents: 500
            });
        }
        catch (error) {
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
    const output = stringOrUndefined(status.output) ||
        stringOrUndefined(terminal?.output) ||
        eventsSummary.textPreview ||
        "";
    return {
        runId: run.runId,
        status: status.status,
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
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function stringOrUndefined(value) {
    return typeof value === "string" && value.length > 0 ? value : undefined;
}
function isAbortLike(error) {
    return error instanceof Error && (error.name === "AbortError" || /abort|timeout/i.test(error.message));
}
//# sourceMappingURL=delegate.js.map
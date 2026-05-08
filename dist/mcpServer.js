import { spawn } from "node:child_process";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadBridgeConfig, redact } from "./config.js";
import { delegateToHermes, startHermesRun } from "./delegate.js";
import { HermesClient } from "./hermesClient.js";
import { ensureHermesApi } from "./lifecycle.js";
import { getEventsInputSchema, healthInputSchema, parseDelegateInput, parseStartRunInput, runIdInputSchema } from "./schema.js";
export function createMcpServer() {
    const server = new McpServer({
        name: "codex-hermes-bridge",
        version: "0.1.0"
    });
    server.registerTool("hermes_delegate", {
        title: "Delegate a task to Hermes",
        description: "Start a Hermes Runs API task, wait for completion, summarize events, and return the final result.",
        inputSchema: {
            task: z.string().describe("Task to delegate to Hermes."),
            cwd: z.string().describe("Absolute working directory Hermes must run in."),
            instructions: z.string().optional().describe("Optional system-style instructions for Hermes."),
            sessionKey: z.string().optional().describe("Optional explicit Hermes session key. Omit for task isolation."),
            timeoutMs: z.number().int().optional().describe("Timeout in milliseconds. Defaults to 30 minutes."),
            includeEvents: z.boolean().optional().describe("Whether to stream/summarize run events. Defaults to true.")
        }
    }, async (args) => jsonResult(await delegateToHermes(parseDelegateInput(args))));
    server.registerTool("hermes_start_run", {
        title: "Start a Hermes run",
        description: "Start a Hermes Runs API task and return immediately with the run id.",
        inputSchema: {
            task: z.string(),
            cwd: z.string(),
            instructions: z.string().optional(),
            sessionKey: z.string().optional()
        }
    }, async (args) => jsonResult(await startHermesRun(parseStartRunInput(args))));
    server.registerTool("hermes_get_run", {
        title: "Get Hermes run status",
        description: "Fetch pollable status for a Hermes run id.",
        inputSchema: {
            runId: z.string()
        }
    }, async (args) => {
        const { runId } = runIdInputSchema.parse(args);
        const config = await loadBridgeConfig();
        const client = new HermesClient({ baseUrl: config.apiBaseUrl, apiKey: config.apiKey });
        return jsonResult(await client.getRun(runId));
    });
    server.registerTool("hermes_get_events", {
        title: "Get Hermes run events",
        description: "Consume and summarize the Hermes SSE event stream for a run.",
        inputSchema: {
            runId: z.string(),
            timeoutMs: z.number().int().optional(),
            maxEvents: z.number().int().optional()
        }
    }, async (args) => {
        const parsed = getEventsInputSchema.parse(args);
        const config = await loadBridgeConfig();
        const client = new HermesClient({ baseUrl: config.apiBaseUrl, apiKey: config.apiKey });
        return jsonResult(await client.collectEvents(parsed.runId, parsed));
    });
    server.registerTool("hermes_stop_run", {
        title: "Stop Hermes run",
        description: "Ask Hermes to interrupt a running task.",
        inputSchema: {
            runId: z.string()
        }
    }, async (args) => {
        const { runId } = runIdInputSchema.parse(args);
        const config = await loadBridgeConfig();
        const client = new HermesClient({ baseUrl: config.apiBaseUrl, apiKey: config.apiKey });
        return jsonResult(await client.stopRun(runId));
    });
    server.registerTool("hermes_health", {
        title: "Check Hermes bridge health",
        description: "Check bridge config, Hermes CLI availability, API health, auth, and optional cwd policy.",
        inputSchema: {
            cwd: z.string().optional()
        }
    }, async (args) => {
        const parsed = healthInputSchema.parse(args);
        const config = await loadBridgeConfig();
        const client = new HermesClient({ baseUrl: config.apiBaseUrl, apiKey: config.apiKey });
        const [apiHealth, hermesVersion] = await Promise.all([client.health(true), getHermesVersion()]);
        let cwdPolicy;
        if (parsed.cwd) {
            try {
                await ensureHermesApi({ ...config, cwd: parsed.cwd, autoStart: false });
                cwdPolicy = "verified";
            }
            catch (error) {
                cwdPolicy = error instanceof Error ? error.message : String(error);
            }
        }
        return jsonResult({
            bridge: "ok",
            apiBaseUrl: client.baseUrl,
            bindHost: config.bindHost,
            apiKey: config.apiKey ? redact(config.apiKey) : "",
            autoStart: config.autoStart,
            hermesVersion,
            apiHealth,
            cwdPolicy
        });
    });
    return server;
}
export async function startMcpServer() {
    const server = createMcpServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
}
function jsonResult(value) {
    return {
        content: [
            {
                type: "text",
                text: JSON.stringify(value, null, 2)
            }
        ]
    };
}
async function getHermesVersion() {
    return new Promise((resolve) => {
        const command = process.platform === "win32" ? "cmd.exe" : "hermes";
        const args = process.platform === "win32" ? ["/d", "/s", "/c", "hermes --version"] : ["--version"];
        const child = spawn(command, args, {
            windowsHide: true
        });
        let output = "";
        child.stdout.on("data", (chunk) => {
            output += String(chunk);
        });
        child.stderr.on("data", (chunk) => {
            output += String(chunk);
        });
        child.on("error", (error) => resolve(`unavailable: ${error.message}`));
        child.on("close", () => resolve(output.trim() || "unavailable"));
    });
}
//# sourceMappingURL=mcpServer.js.map
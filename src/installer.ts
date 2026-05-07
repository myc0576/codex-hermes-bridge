import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { getOrCreateSecret } from "./config.js";

export interface InstallOptions {
  codexHome?: string;
  command?: string;
  dryRun?: boolean;
}

export interface InstallResult {
  codexConfigPath: string;
  agentPath: string;
  command: string;
  dryRun: boolean;
}

const SERVER_NAME = "codex_hermes_bridge";

export async function installCodexIntegration(options: InstallOptions = {}): Promise<InstallResult> {
  const codexHome = options.codexHome || path.join(homedir(), ".codex");
  const configPath = path.join(codexHome, "config.toml");
  const agentsDir = path.join(codexHome, "agents");
  const agentPath = path.join(agentsDir, "hermes.toml");
  const command = options.command || "codex-hermes-bridge";

  const nextConfig = await upsertMcpServerConfig(configPath, command);
  const agentToml = buildHermesAgentToml(command);

  if (!options.dryRun) {
    await getOrCreateSecret();
    await mkdir(codexHome, { recursive: true });
    await mkdir(agentsDir, { recursive: true });
    await writeFile(configPath, nextConfig, "utf8");
    await writeFile(agentPath, agentToml, "utf8");
  }

  return {
    codexConfigPath: configPath,
    agentPath,
    command,
    dryRun: Boolean(options.dryRun)
  };
}

async function upsertMcpServerConfig(configPath: string, command: string): Promise<string> {
  let current = "";
  try {
    current = await readFile(configPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }

  const block = [
    `[mcp_servers.${SERVER_NAME}]`,
    `type = "stdio"`,
    `command = "${escapeTomlString(command)}"`,
    `args = ["serve"]`,
    `startup_timeout_sec = 20`,
    ""
  ].join("\n");

  const lines = current.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `[mcp_servers.${SERVER_NAME}]`);
  if (start === -1) {
    return `${current.replace(/\s*$/, "")}\n\n${block}`;
  }

  let end = start + 1;
  while (end < lines.length && !/^\s*\[/.test(lines[end])) {
    end += 1;
  }
  const nextLines = [...lines.slice(0, start), ...block.trimEnd().split("\n"), ...lines.slice(end)];
  return `${nextLines.join("\n").replace(/\s*$/, "")}\n`;
}

function buildHermesAgentToml(command: string): string {
  return `# codex-hermes-bridge generated agent
name = "hermes"
description = "Delegate bounded tasks to Hermes Agent through codex-hermes-bridge"
model = "gpt-5.4-mini"
model_reasoning_effort = "medium"
developer_instructions = """
You are the Hermes bridge agent inside Codex.

Use the codex-hermes-bridge tools to delegate clearly bounded tasks to Hermes Agent.
Default to task isolation: do not pass sessionKey unless the parent explicitly asks for continuity.
Always pass an absolute cwd. If cwd verification fails, report the exact diagnostic instead of guessing or asking Hermes to cd blindly.
For long-running work, return the run id, current status, event summary, and final output to the parent Codex thread.
Use hermes_stop_run only when asked to cancel a Hermes task or when a timeout policy requires interruption.
"""

[mcp_servers.${SERVER_NAME}]
type = "stdio"
command = "${escapeTomlString(command)}"
args = ["serve"]
startup_timeout_sec = 20
`;
}

function escapeTomlString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

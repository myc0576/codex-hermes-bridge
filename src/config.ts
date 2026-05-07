import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

export interface BridgeConfig {
  apiKey: string;
  apiBaseUrl: string;
  port: number;
  autoStart: boolean;
}

const DEFAULT_PORT = 8642;
const DEFAULT_BASE_URL = `http://127.0.0.1:${DEFAULT_PORT}`;

export function getConfigDir(): string {
  return process.env.CODEX_HERMES_BRIDGE_HOME || path.join(homedir(), ".codex-hermes-bridge");
}

export function getConfigPath(configDir = getConfigDir()): string {
  return path.join(configDir, "config.json");
}

export async function readStoredConfig(configDir = getConfigDir()): Promise<Partial<BridgeConfig>> {
  try {
    const raw = await readFile(getConfigPath(configDir), "utf8");
    return JSON.parse(raw) as Partial<BridgeConfig>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {};
    }
    throw error;
  }
}

export async function getOrCreateSecret(configDir = getConfigDir()): Promise<string> {
  const existing = await readStoredConfig(configDir);
  if (typeof existing.apiKey === "string" && /^[a-f0-9]{64}$/.test(existing.apiKey)) {
    return existing.apiKey;
  }

  const apiKey = randomBytes(32).toString("hex");
  await mkdir(configDir, { recursive: true });
  const nextConfig = {
    ...existing,
    apiKey,
    apiBaseUrl: existing.apiBaseUrl || DEFAULT_BASE_URL,
    port: existing.port || DEFAULT_PORT,
    autoStart: existing.autoStart ?? true
  };
  await writeFile(getConfigPath(configDir), `${JSON.stringify(nextConfig, null, 2)}\n`, { mode: 0o600 });
  return apiKey;
}

export async function loadBridgeConfig(configDir = getConfigDir()): Promise<BridgeConfig> {
  const stored = await readStoredConfig(configDir);
  const apiKey = process.env.HERMES_API_KEY || stored.apiKey || (await getOrCreateSecret(configDir));
  const envBase = process.env.HERMES_API_BASE_URL;
  const port = Number.parseInt(process.env.HERMES_BRIDGE_PORT || String(stored.port || DEFAULT_PORT), 10);
  const apiBaseUrl = envBase || stored.apiBaseUrl || `http://127.0.0.1:${Number.isFinite(port) ? port : DEFAULT_PORT}`;
  const autoStart = process.env.HERMES_BRIDGE_AUTO_START === "false" ? false : stored.autoStart ?? true;

  return {
    apiKey,
    apiBaseUrl,
    port: Number.isFinite(port) ? port : DEFAULT_PORT,
    autoStart
  };
}

export function redact(value: string): string {
  if (!value) {
    return "";
  }
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

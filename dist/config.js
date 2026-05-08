import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
const DEFAULT_PORT = 8642;
export const DEFAULT_BIND_HOST = "127.0.0.1";
const DEFAULT_BASE_URL = `http://${DEFAULT_BIND_HOST}:${DEFAULT_PORT}`;
const TRUE_VALUES = new Set(["1", "true", "yes", "on"]);
const FALSE_VALUES = new Set(["0", "false", "no", "off"]);
export function getConfigDir() {
    return process.env.CODEX_HERMES_BRIDGE_HOME || path.join(homedir(), ".codex-hermes-bridge");
}
export function getConfigPath(configDir = getConfigDir()) {
    return path.join(configDir, "config.json");
}
export async function readStoredConfig(configDir = getConfigDir()) {
    try {
        const raw = await readFile(getConfigPath(configDir), "utf8");
        return JSON.parse(raw);
    }
    catch (error) {
        if (error.code === "ENOENT") {
            return {};
        }
        throw error;
    }
}
export async function getOrCreateSecret(configDir = getConfigDir()) {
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
        bindHost: existing.bindHost || DEFAULT_BIND_HOST,
        port: existing.port || DEFAULT_PORT,
        autoStart: existing.autoStart ?? false
    };
    await writeFile(getConfigPath(configDir), `${JSON.stringify(nextConfig, null, 2)}\n`, { mode: 0o600 });
    return apiKey;
}
export async function loadBridgeConfig(configDir = getConfigDir()) {
    const stored = await readStoredConfig(configDir);
    const apiKey = process.env.HERMES_API_KEY || stored.apiKey || (await getOrCreateSecret(configDir));
    const envBase = process.env.HERMES_API_BASE_URL;
    const bindHost = process.env.HERMES_API_BIND_HOST || stored.bindHost || DEFAULT_BIND_HOST;
    const port = Number.parseInt(process.env.HERMES_BRIDGE_PORT || String(stored.port || DEFAULT_PORT), 10);
    const apiBaseUrl = envBase || stored.apiBaseUrl || `http://${formatHostForUrl(bindHost)}:${Number.isFinite(port) ? port : DEFAULT_PORT}`;
    const autoStart = parseAutoStart(process.env.HERMES_BRIDGE_AUTO_START, stored.autoStart ?? false);
    return {
        apiKey,
        apiBaseUrl,
        bindHost,
        port: Number.isFinite(port) ? port : DEFAULT_PORT,
        autoStart
    };
}
export function redact(value) {
    if (!value) {
        return "";
    }
    return `${value.slice(0, 4)}...${value.slice(-4)}`;
}
function formatHostForUrl(host) {
    return host.includes(":") && !host.startsWith("[") ? `[${host}]` : host;
}
function parseAutoStart(raw, fallback) {
    if (raw === undefined) {
        return fallback;
    }
    const normalized = raw.trim().toLowerCase();
    if (TRUE_VALUES.has(normalized)) {
        return true;
    }
    if (FALSE_VALUES.has(normalized)) {
        return false;
    }
    return fallback;
}
//# sourceMappingURL=config.js.map
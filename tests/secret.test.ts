import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getOrCreateSecret, loadBridgeConfig } from "../src/config.js";

const tempDirs: string[] = [];
const originalEnv = { ...process.env };

afterEach(async () => {
  process.env = { ...originalEnv };
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("secret manager", () => {
  it("creates and reuses a local API secret without printing it", async () => {
    const dir = await mkdtemp(join(tmpdir(), "codex-hermes-bridge-"));
    tempDirs.push(dir);

    const first = await getOrCreateSecret(dir);
    const second = await getOrCreateSecret(dir);

    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(second).toBe(first);
    await expect(readFile(join(dir, "config.json"), "utf8")).resolves.toContain('"apiKey"');
  });

  it("builds the default base URL from an explicit bind host", async () => {
    const dir = await mkdtemp(join(tmpdir(), "codex-hermes-bridge-"));
    tempDirs.push(dir);
    process.env.HERMES_API_BIND_HOST = "::1";

    const config = await loadBridgeConfig(dir);

    expect(config.bindHost).toBe("::1");
    expect(config.apiBaseUrl).toBe("http://[::1]:8642");
  });

  it("keeps bridge-owned gateway auto-start disabled by default", async () => {
    const dir = await mkdtemp(join(tmpdir(), "codex-hermes-bridge-"));
    tempDirs.push(dir);

    const config = await loadBridgeConfig(dir);

    expect(config.autoStart).toBe(false);
  });

  it("allows explicit gateway auto-start opt-in through env", async () => {
    const dir = await mkdtemp(join(tmpdir(), "codex-hermes-bridge-"));
    tempDirs.push(dir);
    process.env.HERMES_BRIDGE_AUTO_START = "true";

    const config = await loadBridgeConfig(dir);

    expect(config.autoStart).toBe(true);
  });
});

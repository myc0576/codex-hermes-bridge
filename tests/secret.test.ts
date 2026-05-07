import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getOrCreateSecret } from "../src/config.js";

const tempDirs: string[] = [];

afterEach(async () => {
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
});

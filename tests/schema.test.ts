import { describe, expect, it } from "vitest";
import { parseDelegateInput } from "../src/schema.js";

describe("delegate input schema", () => {
  it("requires a non-empty task", () => {
    expect(() => parseDelegateInput({ cwd: process.cwd() })).toThrow(/task/i);
  });

  it("requires an absolute cwd", () => {
    expect(() => parseDelegateInput({ task: "inspect", cwd: "relative/path" })).toThrow(/absolute/i);
  });

  it("rejects invalid timeout values", () => {
    expect(() => parseDelegateInput({ task: "inspect", cwd: process.cwd(), timeoutMs: 10 })).toThrow(/timeout/i);
  });

  it("applies safe defaults", () => {
    const parsed = parseDelegateInput({ task: "inspect", cwd: process.cwd() });
    expect(parsed.timeoutMs).toBe(1_800_000);
    expect(parsed.includeEvents).toBe(true);
  });
});

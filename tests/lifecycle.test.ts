import { describe, expect, it } from "vitest";
import { assertAutoStartCompatible, buildHermesGatewayEnv, ensureCwdPolicy } from "../src/lifecycle.js";

describe("Hermes lifecycle", () => {
  it("injects API server and cwd environment for bridge-owned starts", () => {
    const env = buildHermesGatewayEnv({ cwd: "C:\\repo", apiKey: "secret", port: 8642, bindHost: "127.0.0.1" });

    expect(env.API_SERVER_ENABLED).toBe("true");
    expect(env.API_SERVER_HOST).toBe("127.0.0.1");
    expect(env.API_SERVER_KEY).toBe("secret");
    expect(env.API_SERVER_PORT).toBe("8642");
    expect(env.TERMINAL_CWD).toBe("C:\\repo");
    expect(env.HERMES_KANBAN_DISPATCH_IN_GATEWAY).toBe("false");
  });

  it("supports explicit bind host for bridge-owned starts", () => {
    const env = buildHermesGatewayEnv({ cwd: "C:\\repo", apiKey: "secret", port: 8642, bindHost: "::1" });

    expect(env.API_SERVER_HOST).toBe("::1");
  });

  it("rejects non bridge-owned API when cwd cannot be verified", () => {
    expect(() =>
      ensureCwdPolicy({
        requestedCwd: "C:\\repo",
        bridgeOwned: false,
        health: { status: "ok" }
      })
    ).toThrow(/cwd/i);
  });

  it("allows bridge-owned API for the requested cwd", () => {
    expect(() =>
      ensureCwdPolicy({
        requestedCwd: "C:\\repo",
        bridgeOwned: true,
        ownedCwd: "C:\\repo",
        health: { status: "ok" }
      })
    ).not.toThrow();
  });

  it("rejects auto-start when API URL host and bind host differ", () => {
    expect(() => assertAutoStartCompatible("http://remote.example:8642", "127.0.0.1")).toThrow(/does not match/i);
  });

  it("allows auto-start when API URL host and bind host match", () => {
    expect(() => assertAutoStartCompatible("http://127.0.0.1:8642", "127.0.0.1")).not.toThrow();
    expect(() => assertAutoStartCompatible("http://[::1]:8642", "::1")).not.toThrow();
  });
});

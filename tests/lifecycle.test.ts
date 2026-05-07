import { describe, expect, it, vi } from "vitest";
import { buildHermesGatewayEnv, ensureCwdPolicy } from "../src/lifecycle.js";

describe("Hermes lifecycle", () => {
  it("injects API server and cwd environment for bridge-owned starts", () => {
    const env = buildHermesGatewayEnv({ cwd: "C:\\repo", apiKey: "secret", port: 8642 });

    expect(env.API_SERVER_ENABLED).toBe("true");
    expect(env.API_SERVER_HOST).toBe("127.0.0.1");
    expect(env.API_SERVER_KEY).toBe("secret");
    expect(env.API_SERVER_PORT).toBe("8642");
    expect(env.TERMINAL_CWD).toBe("C:\\repo");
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
});

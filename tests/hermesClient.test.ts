import { afterEach, describe, expect, it, vi } from "vitest";
import { HermesClient } from "../src/hermesClient.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("HermesClient", () => {
  it("posts a run with auth and session headers", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ run_id: "run_1", status: "started" }), { status: 202 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const client = new HermesClient({ baseUrl: "http://127.0.0.1:8642", apiKey: "secret" });
    const result = await client.startRun({
      task: "read files",
      cwd: process.cwd(),
      instructions: "be brief",
      sessionKey: "thread-a"
    });

    expect(result.runId).toBe("run_1");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8642/v1/runs",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer secret",
          "X-Hermes-Session-Key": "thread-a"
        })
      })
    );
  });

  it("stops a run through the Runs API", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ run_id: "run_1", status: "stopping" }), { status: 200 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const client = new HermesClient({ baseUrl: "http://127.0.0.1:8642", apiKey: "secret" });
    const result = await client.stopRun("run_1");

    expect(result.status).toBe("stopping");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8642/v1/runs/run_1/stop",
      expect.objectContaining({ method: "POST" })
    );
  });
});

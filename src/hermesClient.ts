import type { EventsSummary, HermesEvent, HermesRunStart, HermesRunStatus, StartRunInput } from "./types.js";

export interface HermesClientOptions {
  baseUrl: string;
  apiKey?: string;
}

export interface CollectEventsOptions {
  timeoutMs: number;
  maxEvents?: number;
}

export class HermesClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;

  constructor(options: HermesClientOptions) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl);
    this.apiKey = options.apiKey;
  }

  async health(detailed = false): Promise<{ ok: boolean; data?: unknown; error?: string }> {
    try {
      const response = await fetch(`${this.baseUrl}${detailed ? "/health/detailed" : "/health"}`, {
        headers: this.headers()
      });
      const data = await readJsonOrText(response);
      return response.ok ? { ok: true, data } : { ok: false, data, error: response.statusText };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  async startRun(input: StartRunInput): Promise<HermesRunStart> {
    const response = await this.request("/v1/runs", {
      method: "POST",
      headers: this.headers(input.sessionKey),
      body: JSON.stringify({
        input: input.task,
        instructions: input.instructions,
        session_id: input.sessionKey,
        store: true
      })
    });
    return {
      runId: String(response.run_id || response.runId || ""),
      status: String(response.status || "started")
    };
  }

  async getRun(runId: string): Promise<HermesRunStatus> {
    return (await this.request(`/v1/runs/${encodeURIComponent(runId)}`, {
      method: "GET",
      headers: this.headers()
    })) as HermesRunStatus;
  }

  async stopRun(runId: string): Promise<HermesRunStatus> {
    return (await this.request(`/v1/runs/${encodeURIComponent(runId)}/stop`, {
      method: "POST",
      headers: this.headers()
    })) as HermesRunStatus;
  }

  async collectEvents(runId: string, options: CollectEventsOptions): Promise<EventsSummary> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs);
    try {
      const response = await fetch(`${this.baseUrl}/v1/runs/${encodeURIComponent(runId)}/events`, {
        method: "GET",
        headers: this.headers(),
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`Hermes events request failed (${response.status}): ${await response.text()}`);
      }
      if (!response.body) {
        return summarizeEvents([]);
      }
      const events = await readSseEvents(response.body, options.maxEvents ?? 200);
      return summarizeEvents(events);
    } finally {
      clearTimeout(timeout);
    }
  }

  private headers(sessionKey?: string): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json"
    };
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }
    if (sessionKey) {
      headers["X-Hermes-Session-Key"] = sessionKey;
    }
    return headers;
  }

  private async request(pathname: string, init: RequestInit): Promise<Record<string, unknown>> {
    const response = await fetch(`${this.baseUrl}${pathname}`, init);
    const body = await readJsonOrText(response);
    if (!response.ok) {
      throw new Error(`Hermes API request failed (${response.status}): ${typeof body === "string" ? body : JSON.stringify(body)}`);
    }
    if (typeof body === "string") {
      return { text: body };
    }
    return body as Record<string, unknown>;
  }
}

export function normalizeBaseUrl(raw: string): string {
  return raw.replace(/\/+$/, "").replace(/\/v1$/, "");
}

async function readJsonOrText(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function readSseEvents(body: ReadableStream<Uint8Array>, maxEvents: number): Promise<HermesEvent[]> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const events: HermesEvent[] = [];

  while (events.length < maxEvents) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1 && events.length < maxEvents) {
      const rawEvent = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const parsed = parseSseEvent(rawEvent);
      if (parsed) {
        events.push(parsed);
        if (isTerminalEvent(parsed)) {
          await reader.cancel();
          return events;
        }
      }
      boundary = buffer.indexOf("\n\n");
    }
  }

  return events;
}

function parseSseEvent(raw: string): HermesEvent | undefined {
  const dataLines = raw
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice("data:".length).trim());
  if (dataLines.length === 0) {
    return undefined;
  }
  const data = dataLines.join("\n");
  if (data === "[DONE]") {
    return { event: "done" };
  }
  try {
    return JSON.parse(data) as HermesEvent;
  } catch {
    return { event: "message.raw", delta: data };
  }
}

export function summarizeEvents(events: HermesEvent[]): EventsSummary {
  const eventCounts: Record<string, number> = {};
  let textPreview = "";
  let terminalEvent: HermesEvent | undefined;

  for (const event of events) {
    const name = String(event.event || "unknown");
    eventCounts[name] = (eventCounts[name] || 0) + 1;
    if (typeof event.delta === "string") {
      textPreview += event.delta;
    }
    if (isTerminalEvent(event)) {
      terminalEvent = event;
    }
  }

  const trimmedPreview = textPreview.length > 4_000 ? `${textPreview.slice(0, 4_000)}...` : textPreview;
  return {
    events: events.slice(-50),
    eventCounts,
    textPreview: trimmedPreview,
    terminalEvent
  };
}

function isTerminalEvent(event: HermesEvent): boolean {
  return ["run.completed", "run.failed", "run.cancelled", "done"].includes(String(event.event || ""));
}

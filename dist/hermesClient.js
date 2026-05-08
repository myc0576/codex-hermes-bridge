export class HermesClient {
    baseUrl;
    apiKey;
    constructor(options) {
        this.baseUrl = normalizeBaseUrl(options.baseUrl);
        this.apiKey = options.apiKey;
    }
    async health(detailed = false) {
        try {
            const response = await fetch(`${this.baseUrl}${detailed ? "/health/detailed" : "/health"}`, {
                headers: this.headers()
            });
            const data = await readJsonOrText(response);
            return response.ok ? { ok: true, data } : { ok: false, data, error: response.statusText };
        }
        catch (error) {
            return { ok: false, error: error instanceof Error ? error.message : String(error) };
        }
    }
    async startRun(input) {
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
    async getRun(runId) {
        return (await this.request(`/v1/runs/${encodeURIComponent(runId)}`, {
            method: "GET",
            headers: this.headers()
        }));
    }
    async stopRun(runId) {
        return (await this.request(`/v1/runs/${encodeURIComponent(runId)}/stop`, {
            method: "POST",
            headers: this.headers()
        }));
    }
    async collectEvents(runId, options) {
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
        }
        finally {
            clearTimeout(timeout);
        }
    }
    headers(sessionKey) {
        const headers = {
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
    async request(pathname, init) {
        const response = await fetch(`${this.baseUrl}${pathname}`, init);
        const body = await readJsonOrText(response);
        if (!response.ok) {
            throw new Error(`Hermes API request failed (${response.status}): ${typeof body === "string" ? body : JSON.stringify(body)}`);
        }
        if (typeof body === "string") {
            return { text: body };
        }
        return body;
    }
}
export function normalizeBaseUrl(raw) {
    return raw.replace(/\/+$/, "").replace(/\/v1$/, "");
}
async function readJsonOrText(response) {
    const text = await response.text();
    if (!text) {
        return {};
    }
    try {
        return JSON.parse(text);
    }
    catch {
        return text;
    }
}
async function readSseEvents(body, maxEvents) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const events = [];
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
function parseSseEvent(raw) {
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
        return JSON.parse(data);
    }
    catch {
        return { event: "message.raw", delta: data };
    }
}
export function summarizeEvents(events) {
    const eventCounts = {};
    let textPreview = "";
    let terminalEvent;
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
function isTerminalEvent(event) {
    return ["run.completed", "run.failed", "run.cancelled", "done"].includes(String(event.event || ""));
}
//# sourceMappingURL=hermesClient.js.map
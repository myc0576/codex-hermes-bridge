import type { EventsSummary, HermesEvent, HermesRunStart, HermesRunStatus, StartRunInput } from "./types.js";
export interface HermesClientOptions {
    baseUrl: string;
    apiKey?: string;
}
export interface CollectEventsOptions {
    timeoutMs: number;
    maxEvents?: number;
}
export declare class HermesClient {
    readonly baseUrl: string;
    private readonly apiKey?;
    constructor(options: HermesClientOptions);
    health(detailed?: boolean): Promise<{
        ok: boolean;
        data?: unknown;
        error?: string;
    }>;
    startRun(input: StartRunInput): Promise<HermesRunStart>;
    getRun(runId: string): Promise<HermesRunStatus>;
    stopRun(runId: string): Promise<HermesRunStatus>;
    collectEvents(runId: string, options: CollectEventsOptions): Promise<EventsSummary>;
    private headers;
    private request;
}
export declare function normalizeBaseUrl(raw: string): string;
export declare function summarizeEvents(events: HermesEvent[]): EventsSummary;

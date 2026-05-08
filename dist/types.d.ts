export type RunStatus = "queued" | "running" | "completed" | "failed" | "cancelled" | "stopping" | "timeout";
export interface DelegateInput {
    task: string;
    cwd: string;
    instructions?: string;
    sessionKey?: string;
    timeoutMs: number;
    includeEvents: boolean;
}
export interface StartRunInput {
    task: string;
    cwd: string;
    instructions?: string;
    sessionKey?: string;
}
export interface HermesRunStart {
    runId: string;
    status: string;
}
export interface HermesRunStatus {
    object?: string;
    run_id?: string;
    runId?: string;
    status: RunStatus | string;
    output?: string;
    error?: string;
    usage?: Record<string, unknown>;
    session_id?: string;
    updated_at?: number;
    created_at?: number;
    last_event?: string;
    [key: string]: unknown;
}
export interface HermesEvent {
    event?: string;
    run_id?: string;
    runId?: string;
    timestamp?: number;
    delta?: string;
    output?: string;
    error?: string;
    usage?: Record<string, unknown>;
    [key: string]: unknown;
}
export interface EventsSummary {
    events: HermesEvent[];
    eventCounts: Record<string, number>;
    textPreview: string;
    terminalEvent?: HermesEvent;
}
export interface DelegateResult {
    runId: string;
    status: RunStatus | string;
    output: string;
    usage?: Record<string, unknown>;
    eventsSummary: EventsSummary;
    diagnostics: BridgeDiagnostics;
}
export interface BridgeDiagnostics {
    apiBaseUrl: string;
    bindHost: string;
    cwd: string;
    cwdVerified: boolean;
    bridgeOwnedGateway: boolean;
    hermesCommand?: string;
    health?: unknown;
}

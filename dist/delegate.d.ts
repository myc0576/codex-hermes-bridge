import type { DelegateInput, DelegateResult, StartRunInput } from "./types.js";
export declare function startHermesRun(input: StartRunInput): Promise<{
    diagnostics: {
        apiBaseUrl: string;
        bindHost: string;
        cwd: string;
        cwdVerified: boolean;
        bridgeOwnedGateway: boolean;
        health: unknown;
    };
    runId: string;
    status: string;
}>;
export declare function delegateToHermes(input: DelegateInput): Promise<DelegateResult>;

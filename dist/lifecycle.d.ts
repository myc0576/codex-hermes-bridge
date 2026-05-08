import { HermesClient } from "./hermesClient.js";
interface BuildEnvInput {
    cwd: string;
    apiKey: string;
    port: number;
    bindHost: string;
}
export interface CwdPolicyInput {
    requestedCwd: string;
    bridgeOwned: boolean;
    ownedCwd?: string;
    health?: unknown;
}
export interface EnsureHermesApiOptions {
    cwd: string;
    apiKey: string;
    apiBaseUrl: string;
    bindHost: string;
    port: number;
    autoStart: boolean;
}
export interface EnsureHermesApiResult {
    client: HermesClient;
    apiBaseUrl: string;
    bridgeOwned: boolean;
    ownedCwd?: string;
    health?: unknown;
}
export declare function buildHermesGatewayEnv(input: BuildEnvInput): NodeJS.ProcessEnv;
export declare function ensureCwdPolicy(input: CwdPolicyInput): void;
export declare function ensureHermesApi(options: EnsureHermesApiOptions): Promise<EnsureHermesApiResult>;
export declare function assertAutoStartCompatible(apiBaseUrl: string, bindHost: string): void;
export {};

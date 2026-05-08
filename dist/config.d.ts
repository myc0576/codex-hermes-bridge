export interface BridgeConfig {
    apiKey: string;
    apiBaseUrl: string;
    bindHost: string;
    port: number;
    autoStart: boolean;
}
export declare const DEFAULT_BIND_HOST = "127.0.0.1";
export declare function getConfigDir(): string;
export declare function getConfigPath(configDir?: string): string;
export declare function readStoredConfig(configDir?: string): Promise<Partial<BridgeConfig>>;
export declare function getOrCreateSecret(configDir?: string): Promise<string>;
export declare function loadBridgeConfig(configDir?: string): Promise<BridgeConfig>;
export declare function redact(value: string): string;

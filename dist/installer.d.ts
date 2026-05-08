export interface InstallOptions {
    codexHome?: string;
    command?: string;
    dryRun?: boolean;
}
export interface InstallResult {
    codexConfigPath: string;
    agentPath: string;
    command: string;
    dryRun: boolean;
}
export declare function installCodexIntegration(options?: InstallOptions): Promise<InstallResult>;

#!/usr/bin/env node
import { installCodexIntegration } from "./installer.js";
import { startMcpServer } from "./mcpServer.js";
async function main(argv) {
    const [command, ...args] = argv;
    if (!command || command === "help" || command === "--help" || command === "-h") {
        printHelp();
        return;
    }
    if (command === "serve") {
        await startMcpServer();
        return;
    }
    if (command === "install") {
        const result = await installCodexIntegration(parseInstallArgs(args));
        console.log(JSON.stringify(result, null, 2));
        return;
    }
    throw new Error(`Unknown command: ${command}`);
}
function parseInstallArgs(args) {
    const options = {};
    for (let index = 0; index < args.length; index += 1) {
        const arg = args[index];
        if (arg === "--codex-home") {
            options.codexHome = args[++index];
        }
        else if (arg === "--command") {
            options.command = args[++index];
        }
        else if (arg === "--dry-run") {
            options.dryRun = true;
        }
        else {
            throw new Error(`Unknown install option: ${arg}`);
        }
    }
    return options;
}
function printHelp() {
    console.log(`codex-hermes-bridge

Usage:
  codex-hermes-bridge serve
  codex-hermes-bridge install [--codex-home <path>] [--command <command>] [--dry-run]

Environment:
  HERMES_API_BASE_URL          Defaults to http://127.0.0.1:8642
  HERMES_API_KEY               Overrides the generated local API key
  HERMES_API_BIND_HOST         Server bind host used for bridge-owned auto-starts, default 127.0.0.1
  HERMES_BRIDGE_PORT           Defaults to 8642
  HERMES_BRIDGE_AUTO_START     Set to true to enable bridge-owned gateway startup
  CODEX_HERMES_BRIDGE_HOME     Defaults to ~/.codex-hermes-bridge
`);
}
main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
});
//# sourceMappingURL=cli.js.map
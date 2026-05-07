# codex-hermes-bridge

`codex-hermes-bridge` is an MCP bridge that lets a Codex custom agent delegate bounded tasks to Hermes Agent through the Hermes Runs API.

It exposes Hermes as tools, not as a Codex model provider. Codex remains the coordinator; Hermes runs the delegated task and sends status, event summaries, and final output back through MCP.

## Install

```bash
npm install -g codex-hermes-bridge
codex-hermes-bridge install
```

For local development:

```bash
npm install
npm run build
node dist/cli.js install --command codex-hermes-bridge --dry-run
```

## Tools

- `hermes_delegate`: start a Hermes run, wait for completion, summarize events, and return the result.
- `hermes_start_run`: start a run and return immediately.
- `hermes_get_run`: fetch pollable run status.
- `hermes_get_events`: consume and summarize the SSE event stream.
- `hermes_stop_run`: request interruption of a running task.
- `hermes_health`: check bridge config, Hermes CLI availability, API health, auth, and cwd policy.

## Security Defaults

The bridge defaults to `127.0.0.1` and a generated local API key stored under `~/.codex-hermes-bridge/config.json`.

Do not expose the Hermes API server on `0.0.0.0` without a strong `API_SERVER_KEY`. The bridge never prints the full generated key.

## CWD Policy

Hermes Runs API currently has no per-run `cwd` field. This bridge therefore refuses to guess.

- If the bridge starts Hermes, it injects `TERMINAL_CWD=<requested cwd>`.
- If Hermes API is already running and the bridge cannot verify that it owns the gateway or that the gateway cwd matches, the tool returns an actionable error.

## Environment Overrides

- `HERMES_API_BASE_URL`
- `HERMES_API_KEY`
- `HERMES_BRIDGE_PORT`
- `HERMES_BRIDGE_AUTO_START=false`
- `CODEX_HERMES_BRIDGE_HOME`

## Development

```bash
npm install
npm test
npm run typecheck
npm run build
```

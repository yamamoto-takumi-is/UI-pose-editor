# Pose Canvas Codex Companion

The Companion is an optional local bridge between the browser UI and an
authenticated Codex CLI. The static application remains usable when it is not
running.

## Requirements and usage

- Node.js and the Codex CLI (`codex-cli 0.145.0` was used during development).
- Sign in to Codex with a ChatGPT account before starting the server.
- No API key is requested or stored. Generations consume the signed-in
  account's Codex allowance.

From the repository root, build the web application, then build and start the
Companion:

```text
npm run build
npm --prefix companion run build
npm --prefix companion start
```

Open `http://127.0.0.1:4317/`. Stop it with Ctrl+C. Check
`http://127.0.0.1:4317/health` before a demo or recording. A static GitHub Pages
deployment intentionally reports the Companion as unavailable; localhost
access from that origin is not part of the demo contract.

The browser submits generation requests to `POST /api/pose-candidates`.

The server listens only on `127.0.0.1`, accepts its own origin and the configured
Vite development origin, limits JSON bodies to 64 KiB, and processes only one
generation at a time. Prompt text is sent through the MCP request store, never
as a shell argument. Codex runs with fixed arguments, stdin, an ephemeral
session, a read-only sandbox, and no shell.

## MCP and troubleshooting

`POST /mcp` exposes only `get_pose_request`, `list_pose_templates`, and
`submit_pose_candidates`. Candidate submissions contain one to three strict
arrays of `PoseCommand`; arbitrary code, URLs, file paths, and shell commands
are not accepted.

Normal logs are written to the terminal and identify generation events by
request ID. They do not record prompts, poses, credentials, or full Codex
output. If `/health` says Codex is unavailable, verify `codex --version` and
Codex authentication in the same terminal. CLI option behavior may vary after
an upgrade; this implementation is verified against `codex-cli 0.145.0`.

The opt-in `npm --prefix companion run smoke` command requires a running
Companion and authenticated Codex. It is intentionally excluded from normal
CI.

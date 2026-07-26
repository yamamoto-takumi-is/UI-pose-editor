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
`http://127.0.0.1:4317/health` before a demo or recording. The local submission
mode intentionally leaves the Companion unavailable; editor, sketch, history,
and export continue to work.

The browser submits generation requests to `POST /api/pose-candidates`.
Browser and server generation deadlines are both 120 seconds. Cancelling the
browser request terminates that generation, and concurrent requests are
rejected while one generation is active.

The server listens only on `127.0.0.1`, accepts its own origin and the configured
Vite development origin, limits JSON bodies to 64 KiB, and processes only one
generation at a time. Prompt text is sent through the MCP request store, never
as a shell argument. Codex runs with fixed arguments, stdin, an ephemeral
session, a read-only sandbox, and no shell.

## Authenticated HTTPS user test

Install ngrok and configure its authtoken outside this repository. Then run
the wrapper with at least one participant email. Google is the default OAuth
provider; use `-OAuthProvider` only to select another supported provider:

```text
scripts\run-user-test-ngrok.cmd -AllowedEmail participant@example.com
```

The script builds both applications, starts ngrok first, reads the HTTPS URL
from ngrok's local API, allows only that origin in the Companion process, and
prints the URL. It refuses to start without OAuth and an allowlisted email.
The email restriction is held in an OS temporary Traffic Policy file only
while the script runs; cleanup removes that file and stops only the child
processes started by the script. No authtoken or email is written into the
repository. Current ngrok documentation recommends Traffic Policy because the
older `--oauth` and `--oauth-allow-email` flags are deprecated.

## MCP and troubleshooting

`POST /mcp` exposes only `get_pose_request`, `list_pose_templates`, and
`submit_pose_candidates`. Candidate submissions contain exactly three strict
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

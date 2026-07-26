const response = await fetch('http://127.0.0.1:4317/health');
if (!response.ok)
  throw new Error(`Companion health returned ${response.status}.`);
const health = await response.json();
if (!health.connected || !health.codexAvailable) {
  throw new Error('Companion or authenticated Codex CLI is unavailable.');
}
console.log(
  'Companion and Codex CLI are available for a manual MCP generation.',
);

/**
 * Server-only switch. BUFFALO_AGENT_ALERTS_ENABLED=1 lets a person's own agent
 * ask for only what is new since it last asked: MCP Events on the signed-in
 * endpoints and a cursor on `buffalo.week`. Unsetting it takes both away; no
 * subscription is stored, so there is nothing to clean up.
 */
export function isAgentAlertsEnabled(): boolean {
  return process.env["BUFFALO_AGENT_ALERTS_ENABLED"] === "1";
}

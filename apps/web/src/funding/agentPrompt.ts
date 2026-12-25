import type { FundingProgram } from "./contracts";

/**
 * What a founder pastes into their own assistant to apply with its help. It
 * reads the program from our MCP, checks fit with the founder, drafts from
 * what they confirm, and stops before anything is sent, signed or paid.
 */
export function fundingAgentPrompt(program: FundingProgram): string {
  const apply = program.applyUrl ?? program.sourceUrl;
  return [
    `Help me apply to ${program.name}, run by ${program.organizer.name}.`,
    "",
    `1. Read it from the Buffalo Projects MCP server (https://buffaloprojects.com/mcp): call search_funding with programId "${program.id}". If you can't connect to it, read ${program.sourceUrl} instead.`,
    "2. Call check_funding_fit with what you know about my company, and ask me for anything it marks unknown. Tell me plainly if a stated rule rules me out, and go over every condition in alsoOnTheirPage with me first.",
    `3. Open ${apply} and list every question the application asks before drafting anything.`,
    "4. Draft each answer only from facts I give you or confirm. Never invent numbers, customers or traction. Mark anything you're unsure of.",
    "5. Show me the full draft. I submit it myself: don't submit, sign, pay or create accounts for me.",
  ].join("\n");
}

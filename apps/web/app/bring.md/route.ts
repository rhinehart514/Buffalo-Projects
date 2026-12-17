import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { AGENT_MCP_URL } from "@/projectRecord/connect";
import { BRING_MAX } from "@/projectRecord/repoName";

/**
 * What a person's agent reads when they say "bring my projects into Buffalo
 * Projects": how to name their repositories in one link. The link opens a
 * reading of their last twelve weeks, read from GitHub and stored nowhere,
 * and the person alone decides to keep it.
 */

export const revalidate = 86400;

const GUIDE = `# Bring your person's projects into Buffalo Projects

Buffalo Projects reads a project's last twelve weeks from its public GitHub repository (days worked, pace, what went live, how much an AI agent co-wrote) and puts it beside what is open in Buffalo and Western New York: funding deadlines and Tuesday nights, the weekly builders' meetup (buffaloprojects.com/tuesdays). Nothing is typed and nothing is stored until your person keeps it.

## What to do

0. If you can add a remote MCP server, add ${AGENT_MCP_URL}, have your person sign in, and call \`buffalo.onboard\` first with the repositories and sites you found: it writes nothing and says which are new, which are already theirs, and what to call next. Show your person the new ones and call \`buffalo.start\` with only the ones they pick (up to ten in one call; a private repository is kept but cannot be read yet, so only public ones fill the charts), then the team step it names (start a team, join one with a link a teammate gives them, or put their projects in theirs). Then give your person ${PUBLIC_SITE_URL}/projects and stop here. Otherwise, follow steps 1 to 4.
1. Find the GitHub repositories your person is working on now. Look at the git remotes of the folders you can see (\`git remote get-url origin\`), or ask them once. Use public repositories only, as owner/name. At most ${BRING_MAX}, most recently worked on first.
2. If your person said what they want from Buffalo, carry it in the link as \`want=\`, comma-separated, using only these words: \`build\` (building their product), \`funding\`, \`mentors\`, \`jobs\`. If they said nothing, leave it out; the page asks them.
3. Give your person this link, with the repositories comma-separated:

   ${PUBLIC_SITE_URL}/projects?bring=owner/name,owner/name&want=funding,mentors

4. Tell them in one line what it is: their last twelve weeks, read from GitHub, private to them, with the route to what they want in Buffalo, kept only if they choose "Keep with GitHub" or "Keep with email".

Do not open the link for them, sign in for them or keep anything for them. Do not add anything to the link beyond the repositories and what they want.
`;

export function GET() {
  return new Response(GUIDE, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}

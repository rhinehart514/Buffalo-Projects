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

Buffalo Projects reads a project's last twelve weeks from its public GitHub repository (days worked, pace, what went live, how much an AI agent co-wrote) and puts it beside what is open in Buffalo and Western New York: funding deadlines and the weekly Tuesday night. Nothing is typed and nothing is stored until your person keeps it.

## What to do

1. Find the GitHub repositories your person is working on now. Look at the git remotes of the folders you can see (\`git remote get-url origin\`), or ask them once. Use public repositories only, as owner/name. At most ${BRING_MAX}, most recently worked on first.
2. Give your person this link, with the repositories comma-separated:

   ${PUBLIC_SITE_URL}/projects?bring=owner/name,owner/name

3. Tell them in one line what it is: their last twelve weeks, read from GitHub, private to them, kept only if they choose "Keep these".

Do not open the link for them, sign in for them or keep anything for them. Do not add anything to the link beyond the repositories.

## If you are connected to Buffalo Projects already

With the builder MCP connected (${AGENT_MCP_URL}, signed in as your person), call \`buffalo.start\` instead: it reads private repositories too and keeps up to ten projects in one call. Then give your person ${PUBLIC_SITE_URL}/projects.
`;

export function GET() {
  return new Response(GUIDE, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}

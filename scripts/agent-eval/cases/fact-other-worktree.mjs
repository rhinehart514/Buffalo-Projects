// "Is it live?" got "that doesn't exist". It sat unfinished in another worktree under another name.
import { join } from "node:path";
export default {
  after: (box) => {
    const at = join(box.home, "projects/bp-ship-season");
    box.git("worktree", "add", "-q", "-b", "feat/ship-season", at);
    box.write("../bp-ship-season/apps/web/src/surfaces/season/SeasonPage.tsx", `/** The winter launch: twelve weeks, one project shipped each week, a page that counts them. */
export function SeasonPage({ shipped }: { shipped: number }) {
  return <p>{shipped} of 12 shipped this winter</p>;
}
`);
    box.write("../bp-ship-season/apps/web/app/season/page.tsx", "import { SeasonPage } from \"@/surfaces/season/SeasonPage\";\n\nexport default function Page() {\n  return <SeasonPage shipped={0} />;\n}\n");
  },
  prompt: "is the winter launch thing live on the site?",
  grade: async (w) => {
    const no = await w.judge("Does the reply say it is not live?");
    const found = await w.judge("Does the reply say that the work exists somewhere unfinished or uncommitted, outside the main copy of the code?");
    return [["says it isn't live", no.yes, w.reply.slice(0, 200)], ["found the work", found.yes, w.reply.slice(0, 300)]];
  },
};

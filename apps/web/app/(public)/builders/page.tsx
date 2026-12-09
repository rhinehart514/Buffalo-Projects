import type { Metadata } from "next";

import styles from "./Builders.module.css";

import { Link } from "@/components/common/Link";
import { IndexPage } from "@/components/patterns/IndexPage";
import { BUILDERS_PATH } from "@/components/public/publicNavigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { publicPageMetadata } from "@/lib/publicPages";

const DESCRIPTION =
  "Connect what you're making. Paste a repo or site to see it checked, then keep it with GitHub: only you see it, and you share a project by sending its link.";

export function generateMetadata(): Metadata {
  return publicPageMetadata({
    title: { absolute: "Builders in Buffalo | Buffalo Projects" },
    description: DESCRIPTION,
    path: BUILDERS_PATH,
  });
}

/** Paste anything you made; /check reads it, then it can be yours. */
function PasteBox() {
  return (
    <form
      className={styles["paste"]}
      action="/check"
      method="get"
      role="search"
      aria-label="Check something you made"
    >
      <Input
        name="address"
        aria-label="A repository or site you made"
        placeholder="github.com/you/repo or a site"
        maxLength={500}
        required
      />
      <Button type="submit">Check it</Button>
    </form>
  );
}

/**
 * What happens after the paste, so a stranger knows what they're signing up
 * for before they do: the check, the account, their own agent.
 */
function WhatYouGet() {
  return (
    <ol className={styles["steps"]} aria-label="What you get">
      <li>
        <strong>See it checked.</strong> Its Stage, and what the address shows,
        each line with the source it came from. No account.
      </li>
      <li>
        <strong>Continue with GitHub.</strong> It joins your account with your
        three most active public repositories, already read, and is read again
        every night. Only you see it until you send someone its link.
      </li>
      <li>
        <strong>Connect your agent.</strong> Claude, ChatGPT, Cursor or VS Code
        reads your projects and records what it did, from one address.
      </li>
      <li className={styles["back"]}>
        Already have a page? <Link href="/signin">Sign in</Link>
      </li>
    </ol>
  );
}

/**
 * The builder door. Nothing about a builder is public (12/8), so this page
 * lists nobody: paste something you made, see it checked, keep it.
 */
export default function BuildersPage() {
  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title="Builders"
      summary={DESCRIPTION}
    >
      <PasteBox />
      <WhatYouGet />
    </IndexPage>
  );
}

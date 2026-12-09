import type { Metadata } from "next";
import { headers } from "next/headers";

import styles from "./Check.module.css";
import { CopyBadge } from "./CopyBadge";
import { publicPage } from "./publicPage";
import { checkPath } from "./shareRead";

import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { Github } from "@/icons";
import { checkRateLimit, ipIdentifier } from "@/lib/http/rateLimit";
import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import {
  checkAddress,
  type AddressCheck,
  type AddressCheckResult,
  type CheckLine,
} from "@/projectRecord/check/addressCheck";
import { PROJECT_CHECK_MCP_TOOL } from "@/projectRecord/check/checkMcp";

const DESCRIPTION =
  "Check anything you've made by its address: a site, a shop page or a public GitHub repository. See the stage it's at and what a stranger sees, each line with where it came from. No account.";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function addressParam(params: Record<string, string | string[] | undefined>) {
  const value = params["address"];
  return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 500) ?? "";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const address = addressParam(await searchParams);
  const host = address ? addressHost(address) : null;
  const metadata = publicPageMetadata({
    title: { absolute: "Check a project · Buffalo Projects" },
    description: DESCRIPTION,
    path: publicPage.path,
    // One address's check is a moment, not a page worth indexing.
    robots: address
      ? { index: false, follow: false }
      : { index: true, follow: true },
  });
  if (host) {
    // A pasted check unfurls as that check: its stage, not the site card.
    const title = `${host}, checked · Buffalo Projects`;
    const card = publicPageUrl(
      `/check/card?address=${encodeURIComponent(address)}`,
    );
    metadata.openGraph = {
      title,
      description: DESCRIPTION,
      url: publicPageUrl(checkPath(address)),
      siteName: "Buffalo Projects",
      type: "website",
      images: [
        {
          url: card,
          width: 1200,
          height: 630,
          alt: `What a check of ${host} found`,
        },
      ],
    };
    metadata.twitter = {
      card: "summary_large_image",
      title,
      description: DESCRIPTION,
      images: [card],
    };
  }
  return metadata;
}

function addressHost(address: string): string | null {
  try {
    const url = new URL(
      /^https?:\/\//iu.test(address) ? address : `https://${address}`,
    );
    return `${url.host.replace(/^www\./u, "")}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    return null;
  }
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageRead =
  | { readonly status: "empty" }
  | { readonly status: "limited" }
  | AddressCheckResult;

async function read(address: string): Promise<PageRead> {
  if (!address) {
    return { status: "empty" };
  }
  const request = new Request(publicPageUrl(publicPage.path), {
    headers: await headers(),
  });
  const limit = await checkRateLimit(
    "api.project-check-public",
    ipIdentifier(request),
  );
  if (!limit.allowed) {
    return { status: "limited" };
  }
  return checkAddress(address);
}

const TONE: Record<CheckLine["tone"], { status: TelemetryTone; word: string }> =
  {
    good: { status: "done", word: "Good" },
    problem: { status: "failed", word: "Problem" },
    fact: { status: "idle", word: "Seen" },
  };

/** "example.com/pricing": where a line came from, short enough to read. */
function sourceLabel(source: string): string {
  try {
    const url = new URL(source);
    const host = url.hostname.replace(/^www\./, "");
    if (host === "api.github.com") {
      return "GitHub";
    }
    const path = url.pathname === "/" ? "" : url.pathname;
    const label = `${host}${path}`;
    return label.length > 48 ? `${label.slice(0, 47)}…` : label;
  } catch {
    return source;
  }
}

function StagePath({ check }: { check: AddressCheck }) {
  const { stage } = check;
  return (
    <section className={styles["stage"]} aria-labelledby="check-stage">
      <h2 id="check-stage">
        {stage.word}
        {stage.quiet && check.repository ? " · quiet" : ""}
      </h2>
      <p className={styles["proof"]}>{stage.proof}</p>
      <ol className={styles["path"]} aria-label="Stages">
        {stage.path.map((step) => (
          <li
            key={step.stage}
            data-reached={step.reached ? "" : undefined}
            aria-current={step.stage === stage.stage ? "step" : undefined}
          >
            {step.word}
          </li>
        ))}
      </ol>
      {stage.next ? <p className={styles["next"]}>{stage.next.line}</p> : null}
    </section>
  );
}

function Lines({ lines }: { lines: readonly CheckLine[] }) {
  return (
    <section aria-labelledby="check-lines" className={styles["lines"]}>
      <h2 id="check-lines">What the address shows</h2>
      <ul>
        {lines.map((line) => (
          <li key={`${line.tone}:${line.text}`}>
            <StatusWord
              status={TONE[line.tone].status}
              className={styles["tone"]}
            >
              {TONE[line.tone].word}
            </StatusWord>
            <span className={styles["text"]}>{line.text}</span>
            <a
              className={styles["source"]}
              href={line.source}
              rel="nofollow noopener noreferrer"
              target="_blank"
            >
              {sourceLabel(line.source)}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The check as a README badge that links back here, so anyone who sees the
 * repository can check their own. It reads the same public evidence.
 */
function ShowIt({ address }: { address: string }) {
  const page = publicPageUrl(checkPath(address));
  const badgePath = `/check/badge.svg?address=${encodeURIComponent(address)}`;
  const badge = publicPageUrl(badgePath);
  const markdown = `[![Checked by Buffalo Projects](${badge})](${page})`;
  return (
    <section className={styles["keep"]} aria-labelledby="check-badge">
      <h2 id="check-badge">Show it in your README</h2>
      <p>
        A badge with this stage, read again every few hours from the same public
        evidence. It links back to this check.
      </p>
      <img
        src={badgePath}
        alt="Checked by Buffalo Projects badge"
        height={20}
      />
      <code className={styles["snippet"]}>{markdown}</code>
      <div className={styles["actions"]}>
        <CopyBadge markdown={markdown} />
      </div>
    </section>
  );
}

/**
 * The reason to come back: one check is a moment; on the person's own page
 * it runs every night. GitHub is the door; email is there for everyone else.
 */
function MakeItYours({ address }: { address: string }) {
  return (
    <section className={styles["keep"]} aria-labelledby="check-keep">
      <h2 id="check-keep">Have it checked every night</h2>
      <p>
        This was one check. Continue with GitHub and this Project joins your
        account with everything else GitHub shows you’ve made, checked every
        night after that. Private: you choose who sees it, by sending a link.
      </p>
      <div className={styles["actions"]}>
        <ButtonLink
          href={`/api/auth/github?address=${encodeURIComponent(address)}`}
        >
          <Github aria-hidden="true" />
          Make it yours
        </ButtonLink>
        <Link
          href={`/signin?redirect=${encodeURIComponent(`/app?add=${encodeURIComponent(address)}`)}`}
          className={styles["alternative"]}
        >
          No GitHub? Use your email
        </Link>
      </div>
      <p className={styles["fine"]}>
        Agents run the same check with <code>{PROJECT_CHECK_MCP_TOOL}</code> on{" "}
        <Link href="/developers">the public MCP</Link>.
      </p>
    </section>
  );
}

function Result({ read }: { read: PageRead }) {
  if (read.status === "empty") {
    return null;
  }
  if (read.status === "limited") {
    return (
      <p className={styles["notice"]} role="status">
        That’s a lot of checks from one place. Try again within the hour.
      </p>
    );
  }
  if (read.status === "refused") {
    return (
      <p className={styles["notice"]} role="status">
        {read.message}
      </p>
    );
  }
  const { check } = read;
  return (
    <article className={styles["result"]} aria-labelledby="check-name">
      <header className={styles["head"]}>
        <h2 id="check-name">{check.name}</h2>
        <p>
          <a href={check.address} rel="nofollow noopener noreferrer">
            {sourceLabel(check.address)}
          </a>{" "}
          · checked{" "}
          <time dateTime={check.checkedAt}>
            {new Date(check.checkedAt).toLocaleString("en-US", {
              timeZone: "America/New_York",
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </time>
        </p>
      </header>
      <StagePath check={check} />
      <Lines lines={check.lines} />
      <MakeItYours address={check.address} />
      <ShowIt address={check.address} />
    </article>
  );
}

export default async function CheckPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const address = addressParam(await searchParams);
  const result = await read(address);
  const structuredData = webPageJsonLd({
    url: publicPageUrl(publicPage.path),
    name: "Check a project",
    description: DESCRIPTION,
  });
  return (
    <FormPage
      title="Check a project"
      summary="Paste the address of anything you’ve made. See the stage it’s at and what a stranger sees. No account, nothing kept."
      align="top"
      width="default"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <form className={styles["form"]} method="get" action="/check">
        <label htmlFor="check-address" className={styles["label"]}>
          A site, a shop page or a public GitHub repository
        </label>
        <div className={styles["row"]}>
          <Input
            id="check-address"
            name="address"
            type="text"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            placeholder="example.com or github.com/you/project"
            defaultValue={address}
            edge="strong"
            required
            maxLength={500}
          />
          <Button type="submit">Check</Button>
        </div>
      </form>
      <Result read={result} />
    </FormPage>
  );
}

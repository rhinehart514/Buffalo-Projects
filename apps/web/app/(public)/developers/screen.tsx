import Link from "next/link";
import type { ReactNode } from "react";

import cliPackage from "../../../../cli/package.json";
import mcpPackage from "../../../../mcp/package.json";

import {
  CLAUDE_CODE_COMMANDS,
  EVENTS_MCP_URL,
  GENERIC_MCP_CONFIG,
  JOBS_CURL,
  JOBS_MCP_URL,
  JOBS_NEXT_PAGE_CURL,
  MCP_CURL,
  PRESENCE_READ_CURL,
  PRESENCE_WRITE_CURL,
  PUBLIC_MCP_URL,
  SAMPLE_RESPONSE,
  SURFACES,
} from "./content";
import { CopyUrl } from "./CopyUrl";
import { Code, CodeBlock, DocSection, inlineLink, prose } from "./parts";
import { ReportListing } from "./ReportListing";

import { ButtonLink } from "@/components/ui/Button";
import { Plate } from "@/components/ui/Plate";
import { JOBS_PARAMETERS } from "@/jobs/restParameters";
import { cn } from "@/lib/utils";

const cliPackageName = cliPackage.name;
const mcpPackageName = mcpPackage.name;

const cliInstall = `npm install --global ${cliPackageName}
buffalo --help
buffalo auth`;

const mcpConfig = `{
  "mcpServers": {
    "buffalo": {
      "command": "npx",
      "args": ["-y", "${mcpPackageName}@latest"],
      "env": {
        "BUFFALO_TOKEN": "bp_your_api_key"
      }
    }
  }
}`;

const jsonTwin = `GET /b/{handle}/json
Accept: application/json`;

function PackageLink({ name }: { name: string }) {
  return (
    <a
      href={`https://www.npmjs.com/package/${name}`}
      target="_blank"
      rel="noopener noreferrer"
      className={cn("font-sans text-[13px]", inlineLink)}
    >
      {name} on npm
    </a>
  );
}

function ContractItem({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-border py-5 first:border-t-0 first:pt-0 last:pb-0">
      <h3 className="text-[15px] font-semibold text-foreground">{title}</h3>
      <p className="mt-2 max-w-[62ch] text-[14px] leading-[1.6] text-foreground-secondary">
        {children}
      </p>
    </div>
  );
}

function SetupStep({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <article className="min-w-0">
      <h3 className="text-[16px] font-semibold text-foreground">{title}</h3>
      <div className="mt-3 space-y-3 text-[14px] leading-[1.6] text-foreground-secondary">
        {children}
      </div>
    </article>
  );
}

function Limit({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="border-t border-border py-5 first:border-t-0 first:pt-0">
      <h3 className="text-[15px] font-semibold text-foreground">{title}</h3>
      <div className="mt-2 max-w-[70ch] text-[14px] leading-[1.65] text-foreground-secondary">
        {children}
      </div>
    </li>
  );
}

function Hero() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto max-w-260 px-6 pb-14 pt-20 md:px-10 md:pb-16 md:pt-28">
        <p className="eyebrow">Developers</p>
        <h1 className="mt-6 max-w-[16ch] text-balance text-[44px] font-semibold leading-[1.02] tracking-normal sm:text-[64px] md:text-[72px]">
          Build with Buffalo jobs and events.
        </h1>
        <p className="mt-7 max-w-[64ch] text-[16px] leading-[1.65] text-foreground-secondary md:text-[18px]">
          Current openings and events across Buffalo and Western New York, from
          a JSON API, MCP servers for AI assistants, and open CSV files. Free,
          and no account or API key is needed.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <ButtonLink render={<a href="#quickstart" />} size="lg">
            Quickstart
          </ButtonLink>
          <ButtonLink
            render={<a href="#limits" />}
            size="lg"
            variant="secondary"
          >
            Data quality and limits
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

function Surfaces() {
  return (
    <DocSection id="surfaces" eyebrow="What you can use" title="Seven ways in.">
      <ul className="mt-9 grid gap-x-10 gap-y-7 md:grid-cols-2">
        {SURFACES.map((surface) => (
          <li
            key={surface.name}
            className="min-w-0 border-t border-border pt-5"
          >
            <h3 className="text-[16px] font-semibold text-foreground">
              <a className="hover:underline" href={surface.href}>
                {surface.name}
              </a>
            </h3>
            <p className="mt-1 break-words font-mono text-[12.5px] text-foreground-secondary">
              {surface.endpoint}
            </p>
            <p className="mt-2 text-[14px] leading-[1.6] text-foreground-secondary">
              {surface.summary}
            </p>
          </li>
        ))}
      </ul>
    </DocSection>
  );
}

function Quickstart() {
  return (
    <DocSection id="quickstart" eyebrow="Quickstart" title="Make a request.">
      <p className={cn("mt-5", prose)}>
        Ten current nursing openings that state their pay:
      </p>
      <div className="mt-6">
        <CodeBlock label="Jobs API request">{JOBS_CURL}</CodeBlock>
      </div>
      <p className={cn("mt-5", prose)}>
        When <Code>pagination.hasMore</Code> is true, pass{" "}
        <Code>pagination.nextCursor</Code> to get the next page:
      </p>
      <div className="mt-4">
        <CodeBlock label="Next page request">{JOBS_NEXT_PAGE_CURL}</CodeBlock>
      </div>
      <div className="mt-6 flex flex-wrap gap-6 text-[14px]">
        <a className={inlineLink} href="/api/jobs?limit=5">
          Open the JSON response
        </a>
        <a className={inlineLink} href="/schemas/job.json">
          Job record JSON Schema
        </a>
      </div>
    </DocSection>
  );
}

const CHATGPT_PROMPTS = [
  "Find Buffalo jobs that do not require a degree and disclose pay.",
  "Find upcoming Buffalo events where I can meet other builders.",
  "Help me compare public Buffalo opportunities for someone interested in manufacturing.",
] as const;

/** Step by step for ChatGPT, which takes one server for jobs and events. */
function ChatGptSetup() {
  return (
    <div id="chatgpt" className="mt-12 scroll-mt-24">
      <h3 className="text-base font-semibold text-foreground">
        Add it to ChatGPT in about a minute
      </h3>
      <ol className={cn("mt-3 list-decimal space-y-3 pl-5", prose)}>
        <li>
          Open{" "}
          <a
            className={inlineLink}
            href="https://chatgpt.com/plugins"
            target="_blank"
            rel="noreferrer"
          >
            ChatGPT Plugins
          </a>
          , select <strong className="text-foreground">+</strong>, then{" "}
          <strong className="text-foreground">Add custom MCP server</strong>.
        </li>
        <li>
          Name it <strong className="text-foreground">Buffalo Projects</strong>{" "}
          and paste this server URL. It carries the jobs and events tools
          together:
          <CopyUrl value={PUBLIC_MCP_URL} />
        </li>
        <li>Leave authentication off. It reads public listings only.</li>
        <li>
          Confirm the warning, then select{" "}
          <strong className="text-foreground">Create as a plugin</strong>.
        </li>
        <li>
          Start a new chat, type <strong className="text-foreground">@</strong>,
          and choose{" "}
          <strong className="text-foreground">Buffalo Projects</strong>.
        </li>
      </ol>
      <p className={cn("mt-4", prose)}>
        Some work and school accounts turn off custom servers. If you don&apos;t
        see the option, ask your workspace admin. Then try asking:
      </p>
      <ul className={cn("mt-3 space-y-2", prose)}>
        {CHATGPT_PROMPTS.map((prompt) => (
          <li key={prompt}>“{prompt}”</li>
        ))}
      </ul>
    </div>
  );
}

function McpSetup() {
  return (
    <DocSection
      id="mcp"
      eyebrow="MCP"
      title="Give your AI assistant Buffalo jobs and events."
    >
      <p className={cn("mt-5", prose)}>
        The MCP servers are read-only and use Streamable HTTP. There is no
        sign-in: leave authentication off when your client asks.
      </p>
      <dl className="mt-7 grid gap-3 text-[14px] leading-[1.6] sm:grid-cols-[180px_minmax(0,1fr)]">
        <dt className="font-semibold text-foreground">Jobs</dt>
        <dd className="break-words font-mono text-[13px] text-foreground-secondary">
          {JOBS_MCP_URL}
        </dd>
        <dt className="font-semibold text-foreground">Events</dt>
        <dd className="break-words font-mono text-[13px] text-foreground-secondary">
          {EVENTS_MCP_URL}
        </dd>
        <dt className="font-semibold text-foreground">Everything public</dt>
        <dd className="break-words font-mono text-[13px] text-foreground-secondary">
          {PUBLIC_MCP_URL}
        </dd>
      </dl>
      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <SetupStep title="Claude Code">
          <CodeBlock label="Claude Code commands">
            {CLAUDE_CODE_COMMANDS}
          </CodeBlock>
        </SetupStep>
        <SetupStep title="Claude">
          <p>
            In Claude, open Settings, then Connectors, and choose{" "}
            <strong className="text-foreground">Add custom connector</strong>.
            Name it Buffalo Jobs and paste the Jobs URL above. Do the same for
            Events if you want both.
          </p>
        </SetupStep>
        <SetupStep title="Other MCP clients">
          <p>
            Add a remote server with the Streamable HTTP URL. In a JSON
            configuration it looks like this:
          </p>
          <CodeBlock label="Generic MCP configuration">
            {GENERIC_MCP_CONFIG}
          </CodeBlock>
        </SetupStep>
      </div>
      <ChatGptSetup />
      <h3 className="mt-12 text-[16px] font-semibold text-foreground">Tools</h3>
      <ul className="mt-3 max-w-[70ch] space-y-2 text-[14px] leading-[1.6] text-foreground-secondary">
        <li>
          <Code>search_jobs</Code>: describe what you want in plain language in{" "}
          <Code>query</Code>, or use explicit filters. The result&apos;s{" "}
          <Code>interpreted</Code> field shows how the query was read.
        </li>
        <li>
          <Code>get_job</Code>: one opening by the ID from a search.
        </li>
        <li>
          <Code>list_job_sources</Code>: each source, its health, when it was
          checked, and how many postings it has.
        </li>
        <li>
          <Code>search_events</Code>, <Code>get_event</Code>, and{" "}
          <Code>list_event_sources</Code> do the same for events.
        </li>
        <li>
          <Code>{PUBLIC_MCP_URL}</Code> adds Organization, Space, and public
          cohort tools such as <Code>network_find_organization</Code>.
        </li>
      </ul>
      <p className={cn("mt-6", prose)}>
        To test without a client, call a tool directly:
      </p>
      <div className="mt-4">
        <CodeBlock label="MCP tool call with curl">{MCP_CURL}</CodeBlock>
      </div>
      <p className={cn("mt-5", prose)}>
        Send search criteria only. The servers don&apos;t accept resumes, names,
        or contact details, and they never apply, register, or contact anyone.
      </p>
    </DocSection>
  );
}

function JobsApiReference() {
  return (
    <DocSection id="jobs-api" eyebrow="Jobs API" title="GET /api/jobs">
      <p className={cn("mt-5", prose)}>
        Returns active openings, newest first. Every parameter is optional. An
        invalid value returns HTTP 400 with an <Code>error</Code> message that
        lists the allowed values.
      </p>
      <div className="mt-8 overflow-x-auto">
        <table className="w-full border-collapse text-left text-[14px] leading-[1.55]">
          <caption className="sr-only">Jobs API query parameters</caption>
          <thead>
            <tr className="border-b border-border">
              <th
                scope="col"
                className="w-[38%] py-3 pr-4 font-semibold text-foreground sm:w-42.5 sm:pr-6"
              >
                Parameter
              </th>
              <th scope="col" className="py-3 font-semibold text-foreground">
                Values
              </th>
            </tr>
          </thead>
          <tbody>
            {JOBS_PARAMETERS.map((parameter) => (
              <tr
                key={parameter.name}
                className="border-b border-border align-top"
              >
                <td className="break-all py-3 pr-4 font-mono text-[13px] text-foreground sm:pr-6">
                  {parameter.name}
                </td>
                <td className="py-3 text-foreground-secondary">
                  {parameter.values}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="mt-12 text-[16px] font-semibold text-foreground">
        Sample response
      </h3>
      <p className={cn("mt-3", prose)}>
        A real response from October 26, 2026, trimmed to one job and the main
        coverage fields. <Code>jobs</Code>, <Code>pagination</Code>, and{" "}
        <Code>coverage</Code> are always present.
      </p>
      <div className="mt-5">
        <CodeBlock label="Sample Jobs API response">
          {SAMPLE_RESPONSE}
        </CodeBlock>
      </div>
      <p className={cn("mt-5", prose)}>
        In this example the employer&apos;s hiring system has no pay field, so{" "}
        <Code>compensation</Code> is empty, while <Code>facts.pay</Code> holds
        the pay stated in the description with the sentence it came from. Read
        pay from <Code>facts.pay</Code>.
      </p>
    </DocSection>
  );
}

function Organizations() {
  return (
    <DocSection
      id="organizations"
      eyebrow="Organizations"
      title="GET /api/organizations/{idOrSlug}"
    >
      <p className={cn("mt-5", prose)}>
        The JSON form of an{" "}
        <Link className={inlineLink} href="/organizations">
          Organization page
        </Link>
        : its identity and the published jobs and events credited to it. Use the
        slug from the page URL, as in{" "}
        <a className={inlineLink} href="/api/organizations/43north">
          /api/organizations/43north
        </a>
        . An Organization page is compiled from public sources. It does not mean
        the organization works with Buffalo Projects.
      </p>
    </DocSection>
  );
}

function ShowingUp() {
  return (
    <DocSection
      id="showing-up"
      eyebrow="Showing up"
      title="Who is going, and going yourself."
    >
      <p className={cn("mt-5", prose)}>
        Anyone can read how many people are going to one night of an event, and
        the names and projects of the people who chose to be shown. No key is
        needed, and any site can call it. Use the event id from the event page
        URL.
      </p>
      <CodeBlock label="Who is going">{PRESENCE_READ_CURL}</CodeBlock>
      <p className={cn("mt-5", prose)}>
        A person’s own key (<Code>buffalo login</Code>, or an API key from
        Settings) lets their CLI, MCP client or agent mark them going, bring a
        project from their Grid, and read their nights with{" "}
        <Code>GET /api/presence</Code>.{" "}
        <Code>DELETE /api/presence?eventId=&amp;date=</Code> takes it back.
        Their nights are also a calendar they can subscribe to from Home.
      </p>
      <CodeBlock label="Mark yourself going">{PRESENCE_WRITE_CURL}</CodeBlock>
    </DocSection>
  );
}

function DataQuality() {
  return (
    <DocSection
      id="limits"
      eyebrow="Data quality and limits"
      title="What the data is, and isn't."
    >
      <ul className="mt-9 max-w-205">
        <Limit title="Coverage is partial">
          We read a list of employer and public sources, not every employer in
          the region, so this is a fraction of all Western New York openings.{" "}
          <Code>coverage.sourceCount</Code> says how many sources today&apos;s
          data came from.{" "}
          <Link className={inlineLink} href="/data/jobs#coverage-rules">
            Which jobs we cover
          </Link>{" "}
          lists the rules and every change to them.
        </Limit>
        <Limit title="Pay appears only when the employer states it">
          We don&apos;t estimate pay. <Code>facts.pay</Code> is set only when
          the posting or hiring system states a figure, and it quotes the text.
          Filter with <Code>payDisclosed=true</Code> to keep only those
          openings.
        </Limit>
        <Limit title="Unstated fields stay unknown">
          When an employer doesn&apos;t say, the field is <Code>unknown</Code>{" "}
          or <Code>null</Code>. A null fact means the posting doesn&apos;t say,
          never no. In <Code>attributes</Code>, a <Code>basis</Code> of{" "}
          <Code>posting</Code> means the posting said it;{" "}
          <Code>classified</Code> means a model read it from the text and passed
          a confidence check, with that confidence.
        </Limit>
        <Limit title="Freshness">
          The data is rebuilt once a day. <Code>checkedAt</Code> is when we last
          confirmed the opening at its source. <Code>firstSeenAt</Code> is when
          it first appeared in our data, which is not the employer&apos;s
          posting date (<Code>postedAt</Code>, when the source gives one). An
          opening leaves the data when the employer takes it down. Things can
          change between checks, so send people to <Code>applicationUrl</Code>{" "}
          and treat the employer as the authority.
        </Limit>
        <Limit title="We respect robots.txt">
          Every request we make is checked against the site&apos;s robots.txt
          automatically, before it is sent. When a site&apos;s robots.txt
          disallows us, we stop reading it and take down what it already
          published. Four sources were paused this way on October 23, 2026.
        </Limit>
        <Limit title="Accuracy is checked every week">
          Each week we compare a sample of postings with the employer&apos;s
          site and publish the result.{" "}
          <Link className={inlineLink} href="/data/jobs#accuracy">
            Accuracy log
          </Link>
        </Limit>
        <Limit title="Rate limits">
          <Code>/api/jobs</Code> returns at most 50 jobs a page and is cached
          for up to a minute; follow cursors for more. The MCP servers are
          rate-limited per IP address and answer HTTP 429 when you go over. The
          data changes once a day, so polling faster gains nothing.
        </Limit>
        <Limit title="Free, with credit">
          Everything here is free, with no key. The{" "}
          <Link className={inlineLink} href="/data/jobs">
            Buffalo Jobs Data
          </Link>{" "}
          files are licensed{" "}
          <a
            className={inlineLink}
            href="https://creativecommons.org/licenses/by/4.0/"
            rel="license"
          >
            CC BY 4.0
          </a>
          : credit Buffalo Projects. The API has no separate license; credit
          Buffalo Projects the same way and keep each opening&apos;s source and
          application link. Job description text belongs to the employer and is
          not covered by the license; quote it with a link to the posting. Use
          the API or files rather than scraping pages, as the{" "}
          <Link className={inlineLink} href="/legal/terms">
            terms
          </Link>{" "}
          ask.
        </Limit>
      </ul>
    </DocSection>
  );
}

function AccountTools() {
  return (
    <>
      <section id="install" className="border-b border-border">
        <div className="mx-auto max-w-260 px-6 py-14 md:px-10 md:py-18">
          <span id="auth" aria-hidden="true" className="block scroll-mt-24" />
          <p className="eyebrow">Existing accounts</p>
          <h2 className="mt-5 max-w-[24ch] text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
            Tools for existing accounts.
          </h2>
          <p className={cn("mt-5", prose)}>
            Both adapters use the same Buffalo Projects API token for hosted
            owner operations. Local inspection can remain local; authenticated
            reads and writes stay within the existing builder account contract.
            None of the public data above needs them.
          </p>

          <div className="mt-9 grid gap-5 md:grid-cols-2">
            <article id="cli" className="min-w-0">
              <p className="eyebrow mb-3">CLI</p>
              <CodeBlock>{cliInstall}</CodeBlock>
              <p className="mt-4 text-[14px] leading-[1.6] text-foreground-secondary">
                The installed binary owns the current command reference. Run{" "}
                <Code>buffalo --help</Code> instead of relying on a copied
                command catalog.
              </p>
              <div className="mt-4">
                <PackageLink name={cliPackageName} />
              </div>
            </article>

            <article id="mcp-tools" className="min-w-0">
              <span
                id="mcp-prompts"
                aria-hidden="true"
                className="block scroll-mt-24"
              />
              <span
                id="resources"
                aria-hidden="true"
                className="block scroll-mt-24"
              />
              <p className="eyebrow mb-3">Account MCP</p>
              <CodeBlock>{mcpConfig}</CodeBlock>
              <p className="mt-4 text-[14px] leading-[1.6] text-foreground-secondary">
                A connected MCP client receives the current tools, resources,
                prompts, and their write annotations directly from the running
                server. The protocol discovery result is the reference.
              </p>
              <div className="mt-4">
                <PackageLink name={mcpPackageName} />
              </div>
            </article>
          </div>
        </div>
      </section>

      <section id="boundary" className="border-b border-border">
        <div className="mx-auto grid max-w-260 gap-10 px-6 py-14 md:grid-cols-[minmax(0,1fr)_minmax(280px,0.72fr)] md:px-10 md:py-18">
          <div>
            <p className="eyebrow">Contract</p>
            <h2 className="mt-5 max-w-[26ch] text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
              Your account and your work.
            </h2>
            <p className="mt-5 max-w-[62ch] text-[15px] leading-[1.65] text-foreground-secondary">
              These adapters are ways to use the inherited Projects boundary.
              They do not create a separate developer product, transfer Project
              ownership, or turn private work into public data.
            </p>
          </div>
          <Plate radius="lg" padding="xl">
            <ContractItem title="Read">
              Hosted private records require the builder&apos;s token. A public
              record can be read only when its owner deliberately shared it.
            </ContractItem>
            <ContractItem title="Write">
              Hosted changes require authenticated owner authority. Agents must
              still stop for explicit approval before recording or publishing
              consequential work.
            </ContractItem>
            <ContractItem title="Current scope">
              Project records, work entries, portable Project Markdown, and the
              approved connections already exposed by each adapter.
            </ContractItem>
          </Plate>
        </div>
      </section>

      <section id="json" className="border-b border-border">
        <div className="mx-auto max-w-260 px-6 py-14 md:px-10 md:py-18">
          <p className="eyebrow">Public projection</p>
          <h2 className="mt-5 max-w-[28ch] text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
            Structured JSON for shared builder records.
          </h2>
          <p className={cn("mt-5", prose)}>
            An inherited public builder record may expose an alternate JSON
            representation. Private Projects, raw work events, credentials, and
            account identifiers are not part of that projection.
          </p>
          <div className="mt-7 max-w-155">
            <CodeBlock>{jsonTwin}</CodeBlock>
          </div>
        </div>
      </section>
    </>
  );
}

export function DevelopersScreen() {
  return (
    <div className="bg-background text-foreground">
      <Hero />
      <Surfaces />
      <Quickstart />
      <McpSetup />
      <JobsApiReference />
      <ReportListing />
      <Organizations />
      <ShowingUp />
      <DataQuality />
      <AccountTools />
    </div>
  );
}

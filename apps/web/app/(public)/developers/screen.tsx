import type { ReactNode } from "react";

import { ChatGptSetup } from "./ChatGptSetup";
import {
  BUILDER_TOOLS,
  EVENTS_CALENDAR_URL,
  EVENTS_CURL,
  JOBS_WIDGET_SNIPPET,
  JOBS_CURL,
  JOBS_NEXT_PAGE_CURL,
  MCP_CURL,
  PRESENCE_READ_CURL,
  PRESENCE_WRITE_CURL,
  PUBLIC_MCP_URL,
  SAMPLE_RESPONSE,
  SURFACES,
} from "./content";
import { Code, CodeBlock, DocSection, inlineLink, prose } from "./parts";
import { ReportListing } from "./ReportListing";

import { Link } from "@/components/common/Link";
import type { DetailHead } from "@/components/patterns/Detail";
import { DetailPage } from "@/components/patterns/Detail";
import { ButtonLink } from "@/components/ui/Button";
import { Plate } from "@/components/ui/Plate";
import {
  EVENTS_WIDGET_SNIPPET,
  FUNDING_WIDGET_SNIPPET,
  OPEN_WIDGET_PATHS,
} from "@/embeds/snippets";
import { EVENTS_PARAMETERS } from "@/events/restParameters";
import { JOBS_PARAMETERS } from "@/jobs/restParameters";
import { cn } from "@/lib/utils";
import { agentClients } from "@/profile/public/record/agentClients";
import {
  AGENT_KEY_PLACEHOLDER,
  AGENT_MCP_URL,
  hostedSnippets,
} from "@/projectRecord/connect";

const cliCommands = `buffalo login
buffalo setup`;

function ContractItem({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-line py-5 first:border-t-0 first:pt-0 last:pb-0">
      <h3 className="text-read font-medium text-ink">{title}</h3>
      <p className="mt-2 text-ink-2">{children}</p>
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
      <h3 className="text-read font-medium text-ink">{title}</h3>
      <div className="mt-3 space-y-3 text-ink-2">{children}</div>
    </article>
  );
}

function Limit({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="border-t border-line py-5 first:border-t-0 first:pt-0">
      <h3 className="text-read font-medium text-ink">{title}</h3>
      <div className="mt-2 text-ink-2">{children}</div>
    </li>
  );
}

/** Every client's setup, from the one list Agents uses too. */
function ClientSteps({ url, label }: { url: string; label?: string }) {
  return (
    <div className="mt-8 grid gap-8 md:grid-cols-2">
      {agentClients(url).map((client) => (
        <SetupStep key={client.client} title={client.client}>
          {client.steps ? <p>{client.steps}</p> : null}
          {client.install ? (
            <ButtonLink
              variant="secondary"
              size="sm"
              href={client.install.href}
              className="mt-3"
            >
              {client.install.label}
            </ButtonLink>
          ) : null}
          {client.code ? (
            <CodeBlock
              label={
                label
                  ? `${client.client} ${label} setup`
                  : `${client.client} setup`
              }
            >
              {client.code}
            </CodeBlock>
          ) : null}
        </SetupStep>
      ))}
    </div>
  );
}

const HEAD: DetailHead = {
  title: "Build with Buffalo jobs and events.",
  eyebrow: "Developers",
  lede: "Current openings and events across Buffalo and Western New York, from a JSON API, open CSV files and one MCP server for agents. No key and no account.",
  more: (
    <div className="flex flex-wrap gap-3">
      <ButtonLink render={<a href="#quickstart" />}>Quickstart</ButtonLink>
      <ButtonLink render={<a href="#limits" />} variant="secondary">
        Data quality and limits
      </ButtonLink>
    </div>
  ),
};

function Surfaces() {
  return (
    <DocSection id="surfaces" eyebrow="What you can use" title="Ways in.">
      <ul className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-2">
        {SURFACES.map((surface) => (
          <li key={surface.name} className="min-w-0 border-t border-line pt-5">
            <h3 className="text-read font-medium text-ink">
              <a className="hover:underline" href={surface.href}>
                {surface.name}
              </a>
            </h3>
            <p className="mt-1 break-words font-sans text-meta text-ink-2">
              {surface.endpoint}
            </p>
            <p className="mt-2 text-ink-2">{surface.summary}</p>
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
      <div className="mt-6 flex flex-wrap gap-6 text-body">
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

function McpSetup() {
  return (
    <DocSection
      id="mcp"
      eyebrow="MCP"
      title="Give your agent Buffalo, and your projects."
    >
      <p className={cn("mt-5", prose)}>
        One server over Streamable HTTP. Every jobs, events, funding and places
        to sell tool works as soon as you add it, with no account. When you ask
        about your own projects, your app opens sign-in, free, and you say yes
        once.{" "}
        <a className={inlineLink} href="#builder-mcp">
          Your projects, from your agent
        </a>
      </p>
      <dl className="mt-6 grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
        <dt className="font-medium text-ink">Server URL</dt>
        <dd className="break-words font-sans text-control text-ink-2">
          {PUBLIC_MCP_URL}
        </dd>
      </dl>
      <ClientSteps url={PUBLIC_MCP_URL} label="public" />
      <p className={cn("mt-4", prose)}>
        <a className={inlineLink} href="#chatgpt">
          Step-by-step ChatGPT setup
        </a>
      </p>
      <p className={cn("mt-4", prose)}>
        Also listed in the{" "}
        <a
          className={inlineLink}
          href="https://registry.modelcontextprotocol.io/v0/servers?search=io.github.rhinehart514/buffalo-projects"
        >
          official MCP Registry
        </a>{" "}
        and on{" "}
        <a
          className={inlineLink}
          href="https://glama.ai/mcp/connectors/io.github.rhinehart514/buffalo-projects"
        >
          Glama
        </a>
        .
      </p>
      <h3 className="mt-12 text-read font-medium text-ink">Tools</h3>
      <ul className="mt-3 space-y-2 text-ink-2">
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
          <Code>report_job_issue</Code>: tell maintainers a listing looks wrong.
          It never changes the listing.
        </li>
        <li>
          <Code>search_events</Code>, <Code>get_event</Code>, and{" "}
          <Code>list_event_sources</Code> do the same for events.
        </li>
        <li>
          <Code>find_organizations</Code> and <Code>get_organization</Code>: an
          Organization with its Jobs and Events.
        </li>
        <li>
          <Code>search_funding</Code>, <Code>check_funding_fit</Code>, and{" "}
          <Code>check_project_address</Code> cover open funding and any
          project&apos;s site or repository.
        </li>
        <li>
          <Code>find_places_to_sell</Code>: markets, shops, shared kitchens and
          studios for makers, and which take new ones. The same search is JSON
          at <Code>GET /api/places-to-sell</Code>.
        </li>
        <li>
          <Code>find_training</Code>: apprenticeships taking applications, and
          local classes and paid training for a trade.
        </li>
        <li>
          <Code>look_up_city_records</Code> reads the City of Buffalo&apos;s
          records for an address or a kind of business, and{" "}
          <Code>search_arts_awards</Code> finds past state arts grants.
        </li>
      </ul>
      <p className={cn("mt-6", prose)}>
        To test without a client, call a tool directly:
      </p>
      <div className="mt-4">
        <CodeBlock label="MCP tool call with curl">{MCP_CURL}</CodeBlock>
      </div>
      <p className={cn("mt-5", prose)}>
        Send search criteria only. The server doesn&apos;t accept resumes,
        names, or contact details, and it never applies, registers, or contacts
        anyone.
      </p>
    </DocSection>
  );
}

function ParameterTable({
  caption,
  rows,
}: {
  caption: string;
  rows: readonly { name: string; values: string }[];
}) {
  return (
    // A labelled, focusable region so a keyboard can scroll it on a phone.
    <div
      className="mt-8 overflow-x-auto"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line">
            <th
              scope="col"
              className="w-[38%] py-3 pr-4 font-medium text-ink sm:w-42.5 sm:pr-6"
            >
              Parameter
            </th>
            <th scope="col" className="py-3 font-medium text-ink">
              Values
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((parameter) => (
            <tr key={parameter.name} className="border-b border-line align-top">
              <td className="break-all py-3 pr-4 font-sans text-control text-ink sm:pr-6">
                {parameter.name}
              </td>
              <td className="py-3 text-ink-2">{parameter.values}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EventsApiReference() {
  return (
    <DocSection id="events-api" eyebrow="Events API" title="GET /api/events">
      <p className={cn("mt-5", prose)}>
        Returns upcoming events, soonest first: the same search, filters and
        response as the MCP&apos;s <Code>search_events</Code>. Every parameter
        is optional. An invalid value returns HTTP 400 with an{" "}
        <Code>error</Code> that names the parameter. Each event carries its
        organizer, <Code>sourceUrl</Code> and <Code>checkedAt</Code>; the
        organizer stays the authority on time, place and registration.
      </p>
      <div className="mt-6">
        <CodeBlock label="Events API request">{EVENTS_CURL}</CodeBlock>
      </div>
      <ParameterTable
        caption="Events API query parameters"
        rows={EVENTS_PARAMETERS}
      />
      <h3 className="mt-12 text-read font-medium text-ink">
        Citywide calendar
      </h3>
      <p className={cn("mt-3", prose)}>
        Subscribe any calendar app to{" "}
        <a className={inlineLink} href="/events/calendar.ics">
          {EVENTS_CALENDAR_URL}
        </a>{" "}
        for every published event. Add <Code>?topic=tech</Code> (or any topic
        above) for one topic. The same events come as{" "}
        <a className={inlineLink} href="/events/feed.xml">
          RSS
        </a>{" "}
        and{" "}
        <a className={inlineLink} href="/events/feed.json">
          JSON Feed
        </a>
        .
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
      <ParameterTable
        caption="Jobs API query parameters"
        rows={JOBS_PARAMETERS}
      />
      <h3 className="mt-12 text-read font-medium text-ink">Sample response</h3>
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

function Widgets() {
  return (
    <DocSection
      id="widgets"
      eyebrow="Widgets"
      title="Put Buffalo funding, events or your own jobs on your site."
    >
      <p className={cn("mt-5", prose)}>
        Paste one iframe. It stays current on its own, runs no script on your
        page, and works on any site. Each row links to its page here and to the
        organizer from there. Add <Code>?via=your-site</Code> so the people you
        send are counted as yours, and <Code>?rows=</Code> (up to 30) to show
        more.
      </p>
      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <div className="min-w-0">
          <h3 className="text-read font-medium text-ink">
            Startup funding, soonest deadline first
          </h3>
          <div className="mt-4">
            <CodeBlock label="Funding widget">
              {FUNDING_WIDGET_SNIPPET}
            </CodeBlock>
          </div>
          <iframe
            className="mt-5 h-120 w-full max-w-xl border-0"
            src={`${OPEN_WIDGET_PATHS.funding}?rows=5&via=developers`}
            title="Startup funding open in Buffalo & WNY, as the widget shows it"
            loading="lazy"
          />
        </div>
        <div className="min-w-0">
          <h3 className="text-read font-medium text-ink">
            Upcoming startup events
          </h3>
          <div className="mt-4">
            <CodeBlock label="Events widget">{EVENTS_WIDGET_SNIPPET}</CodeBlock>
          </div>
          <iframe
            className="mt-5 h-120 w-full max-w-xl border-0"
            src={`${OPEN_WIDGET_PATHS.events}?topic=startups&rows=5&via=developers`}
            title="Startup events in Buffalo, as the widget shows it"
            loading="lazy"
          />
        </div>
        <div className="min-w-0">
          <h3 className="text-read font-medium text-ink">
            One organization’s open jobs
          </h3>
          <p className={cn("mt-2", prose)}>
            <Code>org</Code> is the end of its page address,{" "}
            <Code>/organizations/tapecon</Code>. If the page is yours, it copies
            this line for you.
          </p>
          <div className="mt-4">
            <CodeBlock label="Jobs widget">{JOBS_WIDGET_SNIPPET}</CodeBlock>
          </div>
        </div>
      </div>
      <p className={cn("mt-6", prose)}>
        Any event topic works: <Code>?topic=tech</Code>, <Code>networking</Code>
        , <Code>meetups</Code>, <Code>workshops</Code>,{" "}
        <Code>small-business</Code>, or <Code>all</Code>.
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
        Anyone can read how many people are going to one night of an event. No
        key is needed, and any site can call it. Use the event id from the event
        page URL.
      </p>
      <CodeBlock label="Who is going">{PRESENCE_READ_CURL}</CodeBlock>
      <p className={cn("mt-5", prose)}>
        A person’s own key (<Code>buffalo login</Code>, or an API key from
        Settings) lets their CLI, MCP client or agent mark them going, bring one
        of their projects, and read their nights with{" "}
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
      <ul className="mt-6">
        <Limit title="Coverage is partial">
          We read a list of employer and public sources, not every employer in
          the region, so this is a fraction of all Western New York openings.{" "}
          <Code>coverage.sourceCount</Code> says how many sources today&apos;s
          data came from.{" "}
          <Link
            className={inlineLink}
            href="/methodology/jobs-and-events#coverage"
          >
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
          <Link
            className={inlineLink}
            href="/methodology/jobs-and-events#accuracy"
          >
            Accuracy log
          </Link>
        </Limit>
        <Limit title="Rate limits">
          <Code>/api/jobs</Code> returns at most 50 jobs a page and is cached
          for up to a minute; follow cursors for more. The MCP server is
          rate-limited per IP address and answers HTTP 429 when you go over. The
          data changes once a day, so polling faster gains nothing.
        </Limit>
        <Limit title="Free, with credit">
          Everything here is free. The API and files need no key; the MCP server
          needs a free account. The{" "}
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

function BuilderMcp() {
  return (
    <DocSection
      id="builder-mcp"
      eyebrow="Builder MCP"
      title="Your projects, from your agent."
    >
      <p className={cn("mt-5", prose)}>
        Add the address to Claude, ChatGPT, Claude Code, Cursor or VS Code and
        sign in when it asks. Nothing to paste after that: saying yes makes the
        agent its own key, listed on Agents with its updates, where you can
        rename it, limit it to some projects or switch it off.
      </p>
      <p className={cn("mt-5", prose)}>
        Then say &ldquo;put my projects in Buffalo Projects.&rdquo; Your agent
        starts each one with its repository and site, private to you, and its
        last twelve weeks are checked right then, so the charts fill the same
        day.
      </p>
      <p className={cn("mt-5", prose)}>
        Your agent keeps working in its own tools and adds what happened here. A
        project&rsquo;s Stage moves only on evidence its sources show: a linked
        repository&rsquo;s commits, a passing site check or deploy, a count of
        users, a live payment. Nothing an agent writes moves it.
      </p>
      <h3 className="mt-10 text-read font-medium text-ink">
        {BUILDER_TOOLS.length} tools
      </h3>
      <dl
        aria-label="Builder MCP tools"
        className="mt-4 grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]"
      >
        {BUILDER_TOOLS.map((tool) => (
          <div key={tool.name} className="contents">
            <dt>
              <Code>{tool.name}</Code>
            </dt>
            <dd className="text-ink-2">{tool.does}</dd>
          </div>
        ))}
      </dl>
      <dl className="mt-6 grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
        <dt className="font-medium text-ink">Address</dt>
        <dd className="break-words font-sans text-control text-ink-2">
          {AGENT_MCP_URL}
        </dd>
        <dt className="font-medium text-ink">Transport</dt>
        <dd className="text-ink-2">Streamable HTTP, no session</dd>
        <dt className="font-medium text-ink">Sign-in</dt>
        <dd className="text-ink-2">MCP authorization: OAuth 2.1 with PKCE</dd>
      </dl>
      <ClientSteps url={AGENT_MCP_URL} />
      <p className={cn("mt-10", prose)}>
        A client that can&rsquo;t sign in takes a key instead: make one on
        Agents (<Code>{AGENT_KEY_PLACEHOLDER}</Code>) and send it in an{" "}
        <Code>Authorization: Bearer</Code> header. A request without one is
        refused.
      </p>
      <div className="mt-8 grid gap-8 md:grid-cols-2">
        {hostedSnippets(AGENT_KEY_PLACEHOLDER).map((snippet) => (
          <SetupStep
            key={snippet.client}
            title={`${snippet.client}, with a key`}
          >
            <CodeBlock label={`${snippet.client} setup with a key`}>
              {snippet.code}
            </CodeBlock>
          </SetupStep>
        ))}
      </div>
    </DocSection>
  );
}

function AccountTools() {
  return (
    <>
      <section id="install" className="scroll-mt-24">
        <div className="py-12">
          <span id="auth" aria-hidden="true" className="block scroll-mt-24" />
          <p className="eyebrow">Your account</p>
          <h2 className="mt-2 text-title leading-snug font-medium text-ink">
            Your projects, from your own tools.
          </h2>
          <p className={cn("mt-5", prose)}>
            Two ways in, one account: the <Code>buffalo</Code> command in your
            terminal, and the address below in your AI app. Both see only your
            projects, and only after you sign in. None of the public data above
            needs them.
          </p>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <article id="cli" className="min-w-0">
              <p className="eyebrow mb-3">CLI</p>
              <CodeBlock label="CLI sign-in">{cliCommands}</CodeBlock>
              <p className="mt-4 text-ink-2">
                <Code>buffalo login</Code> opens the browser to sign in.{" "}
                <Code>buffalo setup</Code>, run in a project&apos;s folder,
                links that folder to one of your projects.{" "}
                <Code>buffalo --help</Code> lists the rest.
              </p>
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
              <p className="eyebrow mb-3">Builder MCP</p>
              <CodeBlock label="Builder MCP address">{AGENT_MCP_URL}</CodeBlock>
              <p className="mt-4 text-ink-2">
                Hosted, with nothing to install. Your client gets the current
                tools, resources and prompts from the server itself.{" "}
                <a className={inlineLink} href="#builder-mcp">
                  Connect a client
                </a>
              </p>
            </article>
          </div>
        </div>
      </section>

      <BuilderMcp />

      <section id="boundary" className="scroll-mt-24">
        <div className="grid gap-8 py-12">
          <div>
            <p className="eyebrow">Privacy</p>
            <h2 className="mt-2 text-title leading-snug font-medium text-ink">
              Your account and your work.
            </h2>
          </div>
          <Plate radius="lg" padding="xl">
            <ContractItem title="Private by default">
              Your agent reads and adds updates only on projects you own or were
              added to. Nothing leaves unless you turn on a share link and send
              it.
            </ContractItem>
            <ContractItem title="What stays yours">
              Publishing, who is on a project, and pausing one are done by a
              person, never a key.
            </ContractItem>
          </Plate>
        </div>
      </section>
    </>
  );
}

export function DevelopersScreen() {
  return (
    <DetailPage
      trail={[
        { label: "Buffalo Projects", href: "/" },
        { label: "Developers" },
      ]}
      head={HEAD}
    >
      <Surfaces />
      <Quickstart />
      <McpSetup />
      <ChatGptSetup />
      <JobsApiReference />
      <EventsApiReference />
      <ReportListing />
      <Organizations />
      <Widgets />
      <ShowingUp />
      <DataQuality />
      <AccountTools />
    </DetailPage>
  );
}

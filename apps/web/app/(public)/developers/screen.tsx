import { Link } from "next-view-transitions";
import type { ReactNode } from "react";

import cliPackage from "../../../../cli/package.json";
import mcpPackage from "../../../../mcp/package.json";

import { ButtonLink } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";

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

function CodeBlock({ children }: { children: string }) {
  return (
    <Surface
      as="pre"
      variant="panel"
      radius="lg"
      padding="lg"
      tabIndex={0}
      className="overflow-x-auto whitespace-pre-wrap break-words font-sans text-[12.5px] leading-[1.65] text-foreground-secondary"
    >
      {children}
    </Surface>
  );
}

function PackageLink({ name }: { name: string }) {
  return (
    <a
      href={`https://www.npmjs.com/package/${name}`}
      target="_blank"
      rel="noopener noreferrer"
      className="font-sans text-[13px] text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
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

export function DevelopersScreen() {
  return (
    <main className="bg-background text-foreground">
      <section className="border-b border-border">
        <div className="mx-auto max-w-[1040px] px-6 pb-14 pt-20 md:px-10 md:pb-16 md:pt-28">
          <p className="eyebrow">Compatibility reference</p>
          <h1 className="mt-6 max-w-[14ch] text-balance text-[44px] font-semibold leading-[1.02] tracking-normal sm:text-[64px] md:text-[76px]">
            Tools for existing accounts.
          </h1>
          <p className="mt-7 max-w-[64ch] text-[16px] leading-[1.65] text-foreground-secondary md:text-[18px]">
            The published CLI and MCP adapters keep authenticated Projects and
            work records available to existing users and clients. They are
            maintained compatibility, not an account requirement for the Map,
            Jobs, Events, or the planned working room.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink render={<Link href="/" />} size="lg">
              Explore Buffalo Projects
            </ButtonLink>
            <ButtonLink
              render={<Link href="/app/settings" />}
              size="lg"
              variant="secondary"
            >
              Open account settings
            </ButtonLink>
          </div>
        </div>
      </section>

      <section id="install" className="border-b border-border">
        <div className="mx-auto max-w-[1040px] px-6 py-14 md:px-10 md:py-18">
          <span id="auth" aria-hidden="true" className="block scroll-mt-24" />
          <p className="eyebrow">Install</p>
          <h2 className="mt-5 max-w-[24ch] text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
            Two adapters. One account boundary.
          </h2>
          <p className="mt-5 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
            Both adapters use the same Buffalo Projects API token for hosted
            owner operations. Local inspection can remain local; authenticated
            reads and writes stay within the existing builder account contract.
          </p>

          <div className="mt-9 grid gap-5 md:grid-cols-2">
            <article id="cli" className="min-w-0">
              <p className="eyebrow mb-3">CLI</p>
              <CodeBlock>{cliInstall}</CodeBlock>
              <p className="mt-4 text-[14px] leading-[1.6] text-foreground-secondary">
                The installed binary owns the current command reference. Run{" "}
                <code className="font-sans text-foreground">
                  buffalo --help
                </code>{" "}
                instead of relying on a copied command catalog.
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
              <p className="eyebrow mb-3">MCP</p>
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
        <div className="mx-auto grid max-w-[1040px] gap-10 px-6 py-14 md:grid-cols-[minmax(0,1fr)_minmax(280px,0.72fr)] md:px-10 md:py-18">
          <div>
            <p className="eyebrow">Contract</p>
            <h2 className="mt-5 max-w-[26ch] text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
              Owner-authorized continuity.
            </h2>
            <p className="mt-5 max-w-[62ch] text-[15px] leading-[1.65] text-foreground-secondary">
              These adapters are ways to use the inherited Projects boundary.
              They do not create a separate developer product, transfer Project
              ownership, or turn private work into public data.
            </p>
          </div>
          <Surface variant="panel" radius="lg" padding="xl">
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
          </Surface>
        </div>
      </section>

      <section id="json" className="border-b border-border">
        <div className="mx-auto max-w-[1040px] px-6 py-14 md:px-10 md:py-18">
          <p className="eyebrow">Public projection</p>
          <h2 className="mt-5 max-w-[28ch] text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
            Structured JSON for shared builder records.
          </h2>
          <p className="mt-5 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
            An inherited public builder record may expose an alternate JSON
            representation. Private Projects, raw work events, credentials, and
            account identifiers are not part of that projection.
          </p>
          <div className="mt-7 max-w-[620px]">
            <CodeBlock>{jsonTwin}</CodeBlock>
          </div>
        </div>
      </section>

      <section>
        <div className="mx-auto max-w-[1040px] px-6 py-16 md:px-10 md:py-20">
          <h2 className="max-w-[22ch] text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
            Looking for Buffalo Projects today?
          </h2>
          <p className="mt-5 max-w-[54ch] text-[15px] leading-[1.65] text-foreground-secondary">
            Explore the public Map or see the possible free working room.
            Neither requires these account adapters.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink render={<Link href="/" />} size="lg">
              Explore the map
            </ButtonLink>
            <ButtonLink
              render={<Link href="/open-cohort" />}
              size="lg"
              variant="secondary"
            >
              Working room
            </ButtonLink>
          </div>
        </div>
      </section>
    </main>
  );
}

"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { AgentLog } from "./AgentLog";
import styles from "./Agents.module.css";
import {
  agentHelpKey,
  agentsApi,
  agentsViewKey,
  readAgentHelp,
  type AgentsApi,
} from "./agentsApi";

import {
  CrosshairProvider,
  ShareArea,
  SinceBullet,
  WeekBars,
} from "@/components/patterns/Chart";
import {
  BrandMark,
  ChartCell,
  ChartCellNone,
  ChartRow,
  ChartTable,
  EmptySlot,
  Figure,
  LeadRow,
  LeadSentence,
  PageBar,
  RowHead,
} from "@/components/patterns/Instrument";
import { PageSheet } from "@/components/patterns/PageHead";
import { Panel } from "@/components/patterns/Panel";
import { Peek, PeekAction, PeekSection } from "@/components/patterns/Peek";
import { say } from "@/components/patterns/Say/say";
import { Sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Key } from "@/components/ui/Key";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { Tooltip } from "@/components/ui/Tooltip";
import {
  Eye,
  FolderOpen,
  KeyRound,
  Layers3,
  PenLine,
  Plugs,
  UserCheck,
  Users,
} from "@/icons";
import { counted } from "@/lib/counted";
import { agentMarkOf } from "@/profile/marks";
import { usePhone } from "@/profile/projects/measures/ProjectsTable";
import { percent } from "@/profile/projects/measures/words";
import { ConnectAgent } from "@/profile/public/record/ConnectAgent";
import type { AgentHelp } from "@/projectRecord/agentHelp";
import {
  SCOPE_WORDS,
  type AgentRow,
  type AgentsView,
} from "@/projectRecord/agentsContract";
import { AGENT_MCP_URL, hostedSnippets } from "@/projectRecord/connect";
import { useAuthStore } from "@/stores/authStore";
import { useOwnerRead } from "@/stores/ownerReads";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/*
 * Agents (the Instrument frame): the bar with one blue "Connect an
 * agent", one lead row, then one table where every column is a chart or a
 * row of glyphs: what each agent may do, which projects it reaches, what it
 * recorded a week for twelve weeks, how long since it last recorded, and its
 * switch. A row opens a panel beside the table to rename it, limit it to
 * some projects or switch it off. Activity is read from the records each key
 * wrote; agent help from the Co-Authored-By lines on a repository's commits.
 */

type Project = AgentsView["projects"][number];
type Scope = AgentRow["scopes"][number];

const WEEKS = 12;
const WEEK_MS = 7 * DAY_MS;
const ROW_CHART = 28;
const LEAD_CHART = 22;
const PEEK_CHART = 36;
/** Help is news once a project has this many commits in twelve weeks. */
const NEWS_COMMITS = 20;
/** And agents co-wrote at least this share of them. */
const NEWS_SHARE = 0.5;

type KeyScope = "read" | "record" | "sources" | "manage" | "team";
const DEFAULT_SCOPES: readonly string[] = ["read", "record"];

/** What each permission looks like: one glyph, its words its name. */
const MAY: readonly { scope: KeyScope; glyph: ReactNode }[] = [
  { scope: "read", glyph: <Eye size={16} aria-hidden="true" /> },
  { scope: "record", glyph: <PenLine size={16} aria-hidden="true" /> },
  { scope: "sources", glyph: <Plugs size={16} aria-hidden="true" /> },
  { scope: "manage", glyph: <FolderOpen size={16} aria-hidden="true" /> },
  { scope: "team", glyph: <Users size={16} aria-hidden="true" /> },
];

const COLUMNS = [
  { key: "may", label: "May" },
  { key: "reach", label: "Reaches" },
  { key: "recorded", label: "Updates" },
  { key: "last", label: "Last update" },
  { key: "on", label: "On" },
] as const;

const short = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  month: "short",
  day: "numeric",
});

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

function copyOut(text: string, what: string) {
  void navigator.clipboard.writeText(text).then(
    () => say({ look: "toast", text: `${what} copied`, irreversible: true }),
    () => failed("Select it and copy instead"),
  );
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** "Week to Dec 14": the seven days ending `week` weeks before the end. */
function weekTo(endAt: string, week: number): string {
  const end = Date.parse(endAt) - (WEEKS - 1 - week) * WEEK_MS;
  return `Week to ${short.format(end)}`;
}

/** Whole days since an instant; null when there is none. */
function daysSince(at: string | null, endAt: string): number | null {
  if (!at) {
    return null;
  }
  return Math.max(0, Math.floor((Date.parse(endAt) - Date.parse(at)) / DAY_MS));
}

/** "3 in 4" when a share sits on a plain fraction, else "77% of". */
export function shareWords(share: number): string {
  const plain = [
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [9, 10],
  ].find(([n, d]) => Math.abs(share - n! / d!) <= 0.03);
  return plain ? `${plain[0]} in ${plain[1]}` : `${percent(share)} of`;
}

/**
 * Agents: signed in only. The screen reads the session and sends anyone
 * else to sign in; everything else is AgentsBody.
 */
export function AgentsScreen({ api = agentsApi }: { api?: AgentsApi }) {
  const router = useRouter();
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);

  useEffect(() => {
    if (!initialized) {
      void initialize();
    }
  }, [initialized, initialize]);

  const toSignIn = useCallback(
    () => router.replace(`/signin?redirect=${encodeURIComponent("/agents")}`),
    [router],
  );

  return (
    <AgentsBody
      api={api}
      uid={uid}
      ready={initialized}
      onSignedOut={toSignIn}
    />
  );
}

type Help =
  | { readonly status: "loading" }
  | {
      readonly status: "ready";
      readonly value: Readonly<Record<string, AgentHelp>>;
    }
  | { readonly status: "failed" };

/** The page itself, given who is signed in; it never reads the session. */
export function AgentsBody({
  api,
  uid,
  ready,
  onSignedOut,
}: {
  api: AgentsApi;
  uid: string | null;
  ready: boolean;
  onSignedOut: () => void;
}) {
  const phone = usePhone();
  // Your agents and their help come from the cache every signed-in page
  // shares: shown at once when held, read again behind them.
  const viewRead = useOwnerRead(ready ? uid : null, agentsViewKey(api), () =>
    api.read(),
  );
  const view = viewRead.value ?? null;
  const error = viewRead.error;
  const ids = view ? view.projects.map((project) => project.id) : null;
  const helpRead = useOwnerRead(
    ready ? uid : null,
    ids ? agentHelpKey(api, ids) : null,
    () => readAgentHelp(api, ids ?? []),
  );
  const help: Help = helpRead.value
    ? { status: "ready", value: helpRead.value }
    : helpRead.error
      ? { status: "failed" }
      : { status: "loading" };
  const [connecting, setConnecting] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  // Switched off this visit: the row stays, greyed, so you see it took.
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());

  const reload = () =>
    Promise.all([viewRead.again(), helpRead.again()]).then(() => undefined);

  useEffect(() => {
    if (ready && !uid) {
      onSignedOut();
    }
  }, [ready, uid, onSignedOut]);

  const agents = useMemo(() => view?.agents ?? [], [view]);
  const empty = view !== null && agents.length === 0;
  const showConnect = connecting || empty;
  const opened = agents.find((agent) => agent.id === open) ?? null;

  const switchOff = useCallback(
    async (agent: AgentRow) => {
      try {
        await api.revoke(agent.id);
        setOff((current) => new Set(current).add(agent.id));
        say({
          text: `${agent.name} switched off. Its updates stay.`,
          irreversible: true,
        });
      } catch (err) {
        failed(err instanceof Error ? err.message : "Couldn’t switch it off.");
      }
    },
    [api],
  );

  return (
    <div className={styles["page"]}>
      <PageBar
        title="Agents"
        purpose="What your agents can do, and did"
        action={
          empty ? null : (
            <Button
              size="sm"
              aria-expanded={showConnect}
              aria-controls="connect-agent"
              onClick={() => setConnecting(!showConnect)}
            >
              <Icon name="plus" size={16} />
              Connect an agent
            </Button>
          )
        }
      />
      <PageSheet>
        <div className={styles["body"]}>
          {showConnect ? (
            <ConnectPanel
              api={api}
              projects={view?.projects ?? []}
              onMinted={() => void reload()}
            />
          ) : null}
          {error ? (
            <p className={styles["note"]} role="alert">
              {error}{" "}
              <Button variant="link" size="xs" onClick={() => void reload()}>
                Try again
              </Button>
            </p>
          ) : null}
          <CrosshairProvider>
            {view === null && !error ? (
              <LeadRow label="Your agents" busy>
                {[
                  "Active this week",
                  "Updates",
                  "Agent help",
                  "Last update",
                ].map((label) => (
                  <Figure
                    key={label}
                    label={label}
                    empty={<Skeleton variant="block" />}
                  />
                ))}
              </LeadRow>
            ) : view ? (
              <Lead view={view} help={help} />
            ) : null}
            {agents.length === 0 ? null : phone ? (
              <ul className={styles["phoneRows"]} aria-label="Your agents">
                {agents.map((agent) => (
                  <PhoneRow
                    key={agent.id}
                    agent={agent}
                    endAt={view?.weeksEndAt ?? ""}
                    off={off.has(agent.id)}
                    onOpen={() => setOpen(agent.id)}
                    onOff={() => void switchOff(agent)}
                  />
                ))}
              </ul>
            ) : (
              <ChartTable
                caption="Your agents: what each may do and reach, and its updates over twelve weeks"
                head="Agent"
                columns={COLUMNS}
              >
                {agents.map((agent) => (
                  <AgentTableRow
                    key={agent.id}
                    agent={agent}
                    total={view?.projects.length ?? 0}
                    endAt={view?.weeksEndAt ?? ""}
                    off={off.has(agent.id)}
                    selected={agent.id === open}
                    onOpen={() => setOpen(agent.id)}
                    onOff={() => void switchOff(agent)}
                  />
                ))}
              </ChartTable>
            )}
          </CrosshairProvider>
          {view ? (
            <AgentLog key={uid ?? ""} api={api} initial={view.calls ?? null} />
          ) : null}
        </div>
        {opened && view ? (
          <AgentPeek
            key={opened.id}
            agent={opened}
            projects={view.projects}
            endAt={view.weeksEndAt}
            off={off.has(opened.id)}
            phone={phone}
            api={api}
            onChanged={() => void reload()}
            onOff={() => void switchOff(opened)}
            onClose={() => setOpen(null)}
          />
        ) : null}
      </PageSheet>
    </div>
  );
}

/* ---------- the lead row ---------- */

/** The project whose agent help is news: the most co-written, if enough. */
function newsOf(
  view: AgentsView,
  help: Readonly<Record<string, AgentHelp>>,
): { name: string; help: AgentHelp } | null {
  const best = view.projects
    .flatMap((project) => {
      const h = help[project.id];
      return h && h.overall !== null ? [{ name: project.name, help: h }] : [];
    })
    .filter(
      (item) =>
        sum(item.help.commits) >= NEWS_COMMITS &&
        (item.help.overall ?? 0) >= NEWS_SHARE,
    )
    .sort((a, b) => sum(b.help.agentCommits) - sum(a.help.agentCommits));
  return best[0] ?? null;
}

/**
 * One sentence when there is news (agents co-wrote most of a busy
 * project's changes), else four figures. The fourth figure's slot is where
 * "waiting on you" lands once handoffs have a source.
 */
function Lead({ view, help }: { view: AgentsView; help: Help }) {
  const { agents, weeksEndAt: endAt } = view;
  const news = help.status === "ready" ? newsOf(view, help.value) : null;

  if (news) {
    const { commits, agentCommits, share, overall } = news.help;
    const words = `Agents helped make ${shareWords(overall ?? 0)} changes to ${news.name}`;
    return (
      <LeadRow label="Your agents">
        <LeadSentence
          chart={
            <ShareArea
              label={`${words}: ${sum(agentCommits)} of ${sum(commits)} commits in twelve weeks had an AI agent as co-author.`}
              values={share}
              height={LEAD_CHART}
              title={news.name}
              tip={(w) => ({
                when: weekTo(endAt, w),
                value:
                  share[w] === null || share[w] === undefined
                    ? "Nothing saved"
                    : `${percent(share[w] ?? null)} · ${agentCommits[w] ?? 0} of ${commits[w] ?? 0}`,
              })}
            />
          }
        >
          {words}
        </LeadSentence>
      </LeadRow>
    );
  }

  if (!agents.length) {
    return null;
  }

  const n = agents.length;
  const active = Array.from(
    { length: WEEKS },
    (_, w) => agents.filter((agent) => (agent.weeks[w] ?? 0) > 0).length,
  );
  const recorded = Array.from({ length: WEEKS }, (_, w) =>
    sum(agents.map((agent) => agent.weeks[w] ?? 0)),
  );
  const recordedAll = sum(recorded);

  const helped =
    help.status === "ready"
      ? Object.values(help.value).filter((h) => h.overall !== null)
      : [];
  const commits = Array.from({ length: WEEKS }, (_, w) =>
    sum(helped.map((h) => h.commits[w] ?? 0)),
  );
  const agentCommits = Array.from({ length: WEEKS }, (_, w) =>
    sum(helped.map((h) => h.agentCommits[w] ?? 0)),
  );
  const share = commits.map((c, w) => (c ? (agentCommits[w] ?? 0) / c : null));
  const commitsAll = sum(commits);
  const helpAll = commitsAll ? sum(agentCommits) / commitsAll : null;

  const last = agents
    .map((agent) => agent.lastRecordedAt)
    .filter((at): at is string => at !== null)
    .sort()
    .at(-1);
  const lastDays = daysSince(last ?? null, endAt);

  return (
    <LeadRow label="Your agents">
      <Figure
        label="Active this week"
        value={String(active[WEEKS - 1] ?? 0)}
        unit={`of ${n}`}
        chart={
          <WeekBars
            label={`Active this week: ${active[WEEKS - 1] ?? 0} of ${n} agents added an update.`}
            values={active}
            max={n}
            height={LEAD_CHART}
            tip={(w) => ({
              when: weekTo(endAt, w),
              value: `${active[w] ?? 0} of ${n} active`,
            })}
          />
        }
      />
      <Figure
        label="Updates"
        value={recordedAll.toLocaleString("en-US")}
        unit="in 12 weeks"
        chart={
          <WeekBars
            label={`Updates: ${counted(recordedAll, "update")} added by your agents in twelve weeks.`}
            values={recorded}
            height={LEAD_CHART}
            tip={(w) => ({
              when: weekTo(endAt, w),
              value: counted(recorded[w] ?? 0, "update"),
            })}
          />
        }
      />
      <Figure
        label="Agent help"
        value={percent(helpAll)}
        unit={helpAll === null ? undefined : "of saved work"}
        empty={
          help.status === "loading" ? (
            <Skeleton variant="block" />
          ) : helped.length ? undefined : (
            <EmptySlot sources={[{ name: "github", label: "GitHub" }]} />
          )
        }
        chart={
          <ShareArea
            label={`Agent help: ${percent(helpAll)} of the work saved across your repositories had an AI agent as co-author.`}
            values={share}
            height={LEAD_CHART}
            tip={(w) => ({
              when: weekTo(endAt, w),
              value:
                share[w] === null || share[w] === undefined
                  ? "Nothing saved"
                  : `${percent(share[w] ?? null)} · ${agentCommits[w] ?? 0} of ${commits[w] ?? 0}`,
            })}
          />
        }
      />
      <Figure
        label="Last update"
        value={
          lastDays === null ? "–" : lastDays === 0 ? "today" : `${lastDays}d`
        }
        unit={lastDays === null || lastDays === 0 ? undefined : "ago"}
        tone={lastDays !== null && lastDays >= 14 ? "warn" : undefined}
        chart={
          <SinceBullet
            label={
              lastDays === null
                ? "Last update: nothing yet."
                : `Last update: ${lastDays === 0 ? "today" : `${counted(lastDays, "day")} ago`}.`
            }
            days={lastDays}
            height={LEAD_CHART}
            tip={
              last
                ? { when: short.format(Date.parse(last)), value: "Last update" }
                : null
            }
          />
        }
      />
    </LeadRow>
  );
}

/* ---------- the table ---------- */

/** What an agent may do, a glyph each; what it may not, faint. */
function MayGlyphs({ scopes }: { scopes: readonly Scope[] }) {
  return (
    <ul className={styles["may"]} aria-label="What it may do">
      {MAY.map(({ scope, glyph }) => {
        const may = scopes.includes(scope);
        const words = may
          ? SCOPE_WORDS[scope]
          : `Not: ${SCOPE_WORDS[scope].toLowerCase()}`;
        return (
          <li key={scope}>
            <Tooltip label={words}>
              <span
                className={styles["glyph"]}
                data-off={may ? undefined : ""}
                role="img"
                aria-label={words}
              >
                {glyph}
              </span>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

/** All your projects (a stack), or some (a folder), named in its tooltip. */
function ReachGlyph({ agent }: { agent: AgentRow }) {
  const words =
    agent.projects === null
      ? "Every project you’re on, now and later"
      : agent.projects.length
        ? agent.projects.map((project) => project.name).join(", ")
        : "No project you’re still on";
  return (
    <Tooltip label={words}>
      <span
        className={styles["glyph"]}
        role="img"
        aria-label={`Reaches: ${words}`}
      >
        {agent.projects === null ? (
          <Layers3 size={16} aria-hidden="true" />
        ) : (
          <FolderOpen size={16} aria-hidden="true" />
        )}
      </span>
    </Tooltip>
  );
}

function reachValue(agent: AgentRow, total: number): string {
  return agent.projects === null
    ? `All ${total}`
    : `${agent.projects.length} of ${total}`;
}

/** Its mark, its name (opens the panel) and how it connected, as a glyph. */
function AgentHead({ agent, onOpen }: { agent: AgentRow; onOpen: () => void }) {
  const mark = agentMarkOf(agent.name);
  const via =
    agent.via === "sign-in"
      ? "Connected by signing in"
      : "Connected with a key";
  return (
    <RowHead
      glyph={<BrandMark name={mark.name} label={mark.label} size={20} />}
      name={
        <Button
          variant="link"
          size="sm"
          aria-haspopup="dialog"
          onClick={onOpen}
        >
          {agent.name}
        </Button>
      }
      marks={
        <Tooltip label={via}>
          <span className={styles["via"]} role="img" aria-label={via}>
            {agent.via === "sign-in" ? (
              <UserCheck size={12} aria-hidden="true" />
            ) : (
              <KeyRound size={12} aria-hidden="true" />
            )}
          </span>
        </Tooltip>
      }
    />
  );
}

function RecordedChart({
  agent,
  endAt,
  height,
}: {
  agent: AgentRow;
  endAt: string;
  height: number;
}) {
  const total = sum(agent.weeks);
  return (
    <WeekBars
      label={`${agent.name} added ${counted(total, "update")} in 12 weeks, ${(agent.weeks.at(-1) ?? 0).toLocaleString("en-US")} this week.`}
      values={agent.weeks}
      height={height}
      title={agent.name}
      tip={(w) => ({
        when: weekTo(endAt, w),
        value: counted(agent.weeks[w] ?? 0, "update"),
      })}
    />
  );
}

function OnSwitch({
  agent,
  off,
  onOff,
}: {
  agent: AgentRow;
  off: boolean;
  onOff: () => void;
}) {
  return (
    <Switch
      label={
        off ? `${agent.name} is off` : `${agent.name} is on; switch it off`
      }
      checked={!off}
      disabled={off}
      onChange={(next) => {
        if (!next) {
          onOff();
        }
      }}
    />
  );
}

function AgentTableRow({
  agent,
  total,
  endAt,
  off,
  selected,
  onOpen,
  onOff,
}: {
  agent: AgentRow;
  total: number;
  endAt: string;
  off: boolean;
  selected: boolean;
  onOpen: () => void;
  onOff: () => void;
}) {
  const days = daysSince(agent.lastRecordedAt, endAt);
  return (
    <ChartRow
      head={<AgentHead agent={agent} onOpen={onOpen} />}
      selected={selected}
      quiet={off}
      onOpen={onOpen}
    >
      <ChartCell>
        <MayGlyphs scopes={agent.scopes} />
      </ChartCell>
      <ChartCell value={reachValue(agent, total)}>
        <ReachGlyph agent={agent} />
      </ChartCell>
      <ChartCell value={sum(agent.weeks).toLocaleString("en-US")}>
        <RecordedChart agent={agent} endAt={endAt} height={ROW_CHART} />
      </ChartCell>
      {days === null ? (
        <ChartCellNone label={`${agent.name} has added no updates yet`} />
      ) : (
        <ChartCell
          value={days === 0 ? "today" : `${days}d`}
          tone={days >= 14 ? "warn" : undefined}
          side
        >
          <SinceBullet
            label={`${agent.name} last added an update ${days === 0 ? "today" : `${counted(days, "day")} ago`}.`}
            days={days}
            title={agent.name}
            tip={{
              when: short.format(Date.parse(agent.lastRecordedAt ?? endAt)),
              value: "Last update",
            }}
          />
        </ChartCell>
      )}
      <ChartCell>
        <OnSwitch agent={agent} off={off} onOff={onOff} />
      </ChartCell>
    </ChartRow>
  );
}

function PhoneRow({
  agent,
  endAt,
  off,
  onOpen,
  onOff,
}: {
  agent: AgentRow;
  endAt: string;
  off: boolean;
  onOpen: () => void;
  onOff: () => void;
}) {
  return (
    <li data-quiet={off ? "" : undefined}>
      <div className={styles["phoneHead"]}>
        <AgentHead agent={agent} onOpen={onOpen} />
        <OnSwitch agent={agent} off={off} onOff={onOff} />
      </div>
      <div className={styles["phoneCharts"]}>
        <MayGlyphs scopes={agent.scopes} />
        <div className={styles["phoneChart"]}>
          <span className={styles["phoneValue"]}>
            {sum(agent.weeks).toLocaleString("en-US")}
          </span>
          <RecordedChart agent={agent} endAt={endAt} height={ROW_CHART} />
        </div>
      </div>
    </li>
  );
}

/* ---------- the panel: rename, limit, switch off ---------- */

function AgentPeek({
  agent,
  projects,
  endAt,
  off,
  phone,
  api,
  onChanged,
  onOff,
  onClose,
}: {
  agent: AgentRow;
  projects: readonly Project[];
  endAt: string;
  off: boolean;
  phone: boolean;
  api: AgentsApi;
  onChanged: () => void;
  onOff: () => void;
  onClose: () => void;
}) {
  const mark = agentMarkOf(agent.name);
  const [busy, setBusy] = useState<"name" | "reach" | null>(null);

  async function run(
    which: "name" | "reach",
    work: () => Promise<void>,
    done: string,
    fallback: string,
  ) {
    setBusy(which);
    try {
      await work();
      say({ text: done, irreversible: true });
      onChanged();
    } catch (err) {
      failed(err instanceof Error ? err.message : fallback);
    } finally {
      setBusy(null);
    }
  }

  const body = (
    <Peek
      title={agent.name}
      subtitle={`${agent.via === "sign-in" ? "Signed in" : "Key"} · added ${short.format(Date.parse(agent.createdAt))}`}
      mark={<BrandMark name={mark.name} label={mark.label} size={20} />}
      action={
        <PeekAction>
          <label className={styles["switchLine"]}>
            <OnSwitch agent={agent} off={off} onOff={onOff} />
            <span>{off ? "Off. Its updates stay." : "On"}</span>
          </label>
        </PeekAction>
      }
    >
      <PeekSection title="Updates">
        <div className={styles["peekChart"]}>
          <span className={styles["phoneValue"]}>
            {sum(agent.weeks).toLocaleString("en-US")} in 12 weeks
          </span>
          <RecordedChart agent={agent} endAt={endAt} height={PEEK_CHART} />
        </div>
      </PeekSection>
      <PeekSection title="May">
        <ul className={styles["mayList"]}>
          {MAY.filter(({ scope }) => agent.scopes.includes(scope)).map(
            ({ scope, glyph }) => (
              <li key={scope}>
                <span className={styles["glyph"]} aria-hidden="true">
                  {glyph}
                </span>
                {SCOPE_WORDS[scope]}
              </li>
            ),
          )}
        </ul>
      </PeekSection>
      {off ? null : (
        <>
          <RenameForm
            agent={agent}
            busy={busy === "name"}
            onSave={(name) =>
              void run(
                "name",
                () => api.change(agent.id, { name }),
                `Renamed to ${name}`,
                "Couldn’t rename it.",
              )
            }
          />
          <ReachForm
            agent={agent}
            projects={projects}
            busy={busy === "reach"}
            onSave={(projectIds) =>
              void run(
                "reach",
                () => api.change(agent.id, { projectIds }),
                projectIds === null
                  ? `${agent.name} reaches all your projects`
                  : `${agent.name} reaches ${counted(projectIds.length, "project")}`,
                "Couldn’t change its projects.",
              )
            }
          />
        </>
      )}
    </Peek>
  );

  if (phone) {
    return (
      <div data-instrument="">
        <Sheet title={agent.name} hideTitle onClose={onClose}>
          <div className={styles["peekSheet"]}>{body}</div>
        </Sheet>
      </div>
    );
  }
  return (
    <Panel
      as="aside"
      aria-label={agent.name}
      className={styles["peek"]}
      onEscape={onClose}
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.22 }}
    >
      <div className={styles["peekHead"]}>
        <span className={styles["peekKeys"]}>
          <Key>Esc</Key> closes
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close"
          onClick={onClose}
        >
          <Icon name="x" size={16} />
        </Button>
      </div>
      <div className={styles["peekScroll"]}>{body}</div>
    </Panel>
  );
}

function RenameForm({
  agent,
  busy,
  onSave,
}: {
  agent: AgentRow;
  busy: boolean;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState(agent.name);
  const clean = name.trim();
  return (
    <form
      className={styles["edit"]}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (clean && clean !== agent.name) {
          onSave(clean);
        }
      }}
    >
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <span className={styles["inline"]}>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={agent.via === "sign-in" ? 48 : 60}
          />
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            status={busy ? "pending" : "idle"}
            working="Saving"
            disabled={!clean || clean === agent.name}
          >
            Rename
          </Button>
        </span>
      </Field.Root>
    </form>
  );
}

function ReachForm({
  agent,
  projects,
  busy,
  onSave,
}: {
  agent: AgentRow;
  projects: readonly Project[];
  busy: boolean;
  onSave: (projectIds: string[] | null) => void;
}) {
  const [all, setAll] = useState(agent.projects === null);
  const [picked, setPicked] = useState<readonly string[]>(
    agent.projects?.map((project) => project.id) ?? [],
  );
  const same =
    all === (agent.projects === null) &&
    (all ||
      (picked.length === (agent.projects?.length ?? 0) &&
        picked.every((id) => agent.projects?.some((p) => p.id === id))));
  return (
    <form
      className={styles["edit"]}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSave(all ? null : [...picked]);
      }}
    >
      <ProjectPicker
        all={all}
        picked={picked}
        projects={projects}
        onAll={setAll}
        onPicked={setPicked}
      />
      <div>
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          status={busy ? "pending" : "idle"}
          working="Saving"
          disabled={same || (!all && picked.length === 0)}
        >
          Limit to these
        </Button>
      </div>
    </form>
  );
}

function ProjectPicker({
  all,
  picked,
  projects,
  onAll,
  onPicked,
}: {
  all: boolean;
  picked: readonly string[];
  projects: readonly Project[];
  onAll: (all: boolean) => void;
  onPicked: (picked: readonly string[]) => void;
}) {
  return (
    <fieldset className={styles["picker"]}>
      <legend className={styles["legend"]}>Reaches</legend>
      <Checkbox
        label="All my projects, now and later"
        checked={all}
        onCheckedChange={(checked) => onAll(checked)}
      />
      {all
        ? null
        : projects.map((project) => (
            <Checkbox
              key={project.id}
              label={project.name}
              checked={picked.includes(project.id)}
              onCheckedChange={(checked) =>
                onPicked(
                  checked
                    ? [...picked, project.id]
                    : picked.filter((id) => id !== project.id),
                )
              }
            />
          ))}
      {!all && projects.length === 0 ? (
        <p className={styles["note"]}>You’re not on a project yet.</p>
      ) : null}
    </fieldset>
  );
}

/* ---------- connecting ---------- */

/** Under the bar: the address for any agent, or a key you paste. */
function ConnectPanel({
  api,
  projects,
  onMinted,
}: {
  api: AgentsApi;
  projects: readonly Project[];
  onMinted: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [minted, setMinted] = useState<{ label: string; token: string } | null>(
    null,
  );
  return (
    <section
      id="connect-agent"
      className={styles["connect"]}
      aria-label="Connect an agent"
    >
      <ConnectAgent showConnected={false} folded />
      <div className={styles["keyBlock"]}>
        {minted ? (
          <MintedKey
            {...minted}
            onDone={() => {
              setMinted(null);
              onMinted();
            }}
          />
        ) : adding ? (
          <MakeKey
            api={api}
            projects={projects}
            onCancel={() => setAdding(false)}
            onMinted={(label, token) => {
              setAdding(false);
              setMinted({ label, token });
            }}
          />
        ) : (
          <Button variant="secondary" size="sm" onClick={() => setAdding(true)}>
            <KeyRound size={16} aria-hidden="true" />
            Make a key
          </Button>
        )}
      </div>
    </section>
  );
}

function MakeKey({
  api,
  projects,
  onCancel,
  onMinted,
}: {
  api: AgentsApi;
  projects: readonly Project[];
  onCancel: () => void;
  onMinted: (label: string, token: string) => void;
}) {
  const [label, setLabel] = useState("");
  const [scopes, setScopes] = useState<readonly string[]>(DEFAULT_SCOPES);
  const [all, setAll] = useState(true);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [working, setWorking] = useState(false);
  const name = label.trim();
  const ready =
    Boolean(name) && scopes.length > 0 && (all || picked.length > 0);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) {
      return;
    }
    setWorking(true);
    try {
      onMinted(
        name,
        await api.mint({
          label: name,
          scopes,
          projectIds: all ? null : picked,
        }),
      );
    } catch (err) {
      failed(err instanceof Error ? err.message : "Couldn’t make the key.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <form className={styles["edit"]} onSubmit={(event) => void submit(event)}>
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <Input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          maxLength={60}
          placeholder="Claude on my laptop"
          autoFocus
        />
      </Field.Root>
      <fieldset className={styles["picker"]}>
        <legend className={styles["legend"]}>May</legend>
        {MAY.map(({ scope, glyph }) => (
          <span key={scope} className={styles["mayPick"]}>
            <span className={styles["glyph"]} aria-hidden="true">
              {glyph}
            </span>
            <Checkbox
              label={SCOPE_WORDS[scope]}
              checked={scopes.includes(scope)}
              onCheckedChange={(checked) =>
                setScopes((current) =>
                  checked
                    ? [...current, scope]
                    : current.filter((value) => value !== scope),
                )
              }
            />
          </span>
        ))}
      </fieldset>
      <ProjectPicker
        all={all}
        picked={picked}
        projects={projects}
        onAll={setAll}
        onPicked={setPicked}
      />
      <div className={styles["formActions"]}>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          status={working ? "pending" : "idle"}
          working="Making"
          disabled={!ready}
        >
          Make key
        </Button>
      </div>
    </form>
  );
}

/** The key, shown once: it is never stored where it can be read again. */
function MintedKey({
  label,
  token,
  onDone,
}: {
  label: string;
  token: string;
  onDone: () => void;
}) {
  return (
    <div className={styles["edit"]}>
      <p className={styles["note"]}>
        {label}’s key, shown once. Give your agent {AGENT_MCP_URL} with this key
        as a bearer token.
      </p>
      <code className={styles["secret"]}>{token}</code>
      {hostedSnippets(token).map((snippet) => (
        <div key={snippet.client} className={styles["snippet"]}>
          <p className={styles["note"]}>{snippet.client}</p>
          <pre className={styles["secret"]}>{snippet.code}</pre>
        </div>
      ))}
      <div className={styles["formActions"]}>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => copyOut(token, "Key")}
        >
          Copy key
        </Button>
        <Button variant="secondary" size="sm" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}

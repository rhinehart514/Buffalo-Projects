"use client";

import type { KeyConnector, SourceConnector } from "@buffalo/schema";
import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  connectYourSource,
  signInAtSquare,
  type ConnectorOffer,
} from "./actions";
import { wouldFill } from "./coverage";
import { CoverageTiles } from "./CoverageMap";
import styles from "./sources.module.css";

import { Link } from "@/components/common/Link";
import { BrandMark, StageGlyph } from "@/components/patterns/Instrument";
import { SourceStamp } from "@/components/patterns/PageHead";
import { Panel } from "@/components/patterns/Panel";
import { Peek, PeekSection } from "@/components/patterns/Peek";
import { Sheet } from "@/components/patterns/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Key } from "@/components/ui/Key";
import { NativeSelect } from "@/components/ui/Select";
import { sourceMark } from "@/profile/marks";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import type { SourceRow } from "@/projectRecord/connectors/connect";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * A project's sources beside the map (the Workbench idea): its cells
 * as tiles, the key field in place (no pop-up), outlining the cells the key
 * fills before Connect is pressed, then each source it reads. Square has no
 * key: its button goes to Square's own sign-in and back here. The same
 * panel answers an agent's consent link (?connect=stripe&project=…).
 */

export const STATE_WORD: Record<SourceRow["state"], string> = {
  reading: "Reading",
  failing: "Failing",
  reconnect: "Needs reconnecting",
  waiting: "Not connected",
  "not-connected": "Not connected",
  idle: "Not read",
};

/** A source that needs its owner: failing, refused or its key gone. */
export function needsYou(row: SourceRow): boolean {
  return (
    row.state === "failing" ||
    row.state === "reconnect" ||
    row.state === "not-connected"
  );
}

/** What each service calls its read-only key, and how one looks. */
const KEYS: Record<KeyConnector, { label: string; placeholder: string }> = {
  stripe: { label: "Restricted key", placeholder: "rk_live_…" },
  plausible: { label: "Stats API key", placeholder: "Paste the key" },
};

export function SourcePanel({
  item,
  projects,
  r,
  rows,
  offers,
  connector,
  asked,
  owner,
  canStoreKeys,
  phone,
  onPick,
  onClose,
  onConnected,
  onRemove,
}: {
  /** Null: opened from the bar, the project is chosen in the panel. */
  item: YourProject | null;
  /** The projects whose owner may connect, to choose from. */
  projects: readonly YourProject[];
  r: ProjectReadings | undefined;
  rows: readonly SourceRow[];
  offers: readonly ConnectorOffer[];
  connector: SourceConnector | null;
  asked: boolean;
  owner: boolean;
  canStoreKeys: boolean;
  phone: boolean;
  onPick: (projectId: string, connector: SourceConnector | null) => void;
  onClose: () => void;
  onConnected: (label: string, last4: string) => Promise<void>;
  onRemove: (row: SourceRow) => Promise<void>;
}) {
  const connected = r?.connected ?? [];
  const offer = offers.find((o) => o.connector === connector) ?? null;
  const fills = connector ? wouldFill(connector, connected) : [];
  const title = item?.project.name ?? "Connect a source";
  const hasRepo = connected.includes("repo") || connected.includes("site");

  const body = (
    <Peek
      title={title}
      subtitle={
        asked && offer ? (
          <span className={styles["asked"]}>
            <BrandMark name="agent" label="Your agent" size={16} />
            <Icon name="chevronRight" size={14} />
            <BrandMark name={offer.connector} label={offer.name} size={16} />
            <span>Your agent asks to connect {offer.name}</span>
          </span>
        ) : undefined
      }
    >
      {item ? <StageGlyph stage={item.project.stage} word /> : null}
      {!item ? (
        <label className={styles["line"]}>
          <span className={styles["lineLabel"]}>Project</span>
          <NativeSelect
            value=""
            onChange={(event) => onPick(event.target.value, connector)}
          >
            <option value="">Choose a project</option>
            {projects.map((p) => (
              <option key={p.project.id} value={p.project.id}>
                {p.project.name}
              </option>
            ))}
          </NativeSelect>
        </label>
      ) : null}
      {item ? <CoverageTiles item={item} r={r} fills={fills} /> : null}
      {item && owner ? (
        <PeekSection title="Connect">
          <div
            className={styles["choices"]}
            role="group"
            aria-label="Source to connect"
          >
            {offers.map((o) => (
              <Button
                key={o.connector}
                variant={o.connector === connector ? "secondary" : "ghost"}
                size="sm"
                aria-pressed={o.connector === connector}
                onClick={() => onPick(item.project.id, o.connector)}
              >
                <BrandMark name={o.connector} label={o.name} size={16} />
                {o.name}
              </Button>
            ))}
          </div>
          {offer?.signsIn ? (
            <SignInForm
              key={`${item.project.id}:${offer.connector}`}
              offer={offer}
              projectId={item.project.id}
              canStoreKeys={canStoreKeys}
            />
          ) : offer && isKeyed(offer) ? (
            <KeyForm
              key={`${item.project.id}:${offer.connector}`}
              offer={offer}
              projectId={item.project.id}
              canStoreKeys={canStoreKeys}
              onConnected={onConnected}
            />
          ) : null}
          {!hasRepo ? (
            <div className={styles["repoLine"]}>
              <span className={styles["repoMarks"]}>
                <BrandMark name="github" label="GitHub" size={16} />
                <BrandMark name="site" label="A site" size={16} />
              </span>
              <span>A repository or site</span>
              <ButtonLink
                href={item.project.path}
                render={<Link href={item.project.path} />}
                variant="secondary"
                size="xs"
              >
                Add on the project
              </ButtonLink>
            </div>
          ) : null}
        </PeekSection>
      ) : null}
      {item && rows.length ? (
        <PeekSection title="Reads">
          <ul className={styles["panelRows"]}>
            {rows.map((row) => {
              const mark = sourceMark(row);
              return (
                <li
                  key={row.sourceId}
                  data-needs={needsYou(row) ? "" : undefined}
                >
                  <BrandMark name={mark.name} label={mark.label} size={16} />
                  <span className={styles["panelRowName"]}>{row.label}</span>
                  {needsYou(row) ? (
                    <span className={styles["stateWord"]}>
                      {STATE_WORD[row.state]}
                    </span>
                  ) : (
                    <SourceStamp
                      from={row.label}
                      checkedAt={row.lastReadAt}
                      look="row"
                    />
                  )}
                  {row.canChange ? (
                    <Button
                      variant="ghost"
                      size="xs"
                      aria-label={`Remove ${row.label}`}
                      onClick={() => void onRemove(row)}
                    >
                      Remove
                    </Button>
                  ) : null}
                  {needsYou(row) && row.reason ? (
                    <p className={styles["reason"]}>{row.reason}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </PeekSection>
      ) : null}
    </Peek>
  );

  if (phone) {
    return (
      <div data-instrument="">
        <Sheet title={title} hideTitle onClose={onClose}>
          <div className={styles["panelSheet"]}>{body}</div>
        </Sheet>
      </div>
    );
  }
  return (
    <Panel
      as="aside"
      aria-label={title}
      className={styles["panel"]}
      onEscape={onClose}
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.22 }}
    >
      <div className={styles["panelHead"]}>
        <span className={styles["panelKeys"]}>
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
      <div className={styles["panelScroll"]}>{body}</div>
    </Panel>
  );
}

type KeyOffer = ConnectorOffer & { readonly connector: KeyConnector };

function isKeyed(offer: ConnectorOffer): offer is KeyOffer {
  return offer.connector in KEYS;
}

function CantStore() {
  return (
    <p className={styles["problem"]} role="alert">
      Buffalo Projects can’t store keys safely yet, so sources can’t be
      connected. Nothing you need to do.
    </p>
  );
}

/** What it reads, then the service's own sign-in page. */
function SignInForm({
  offer,
  projectId,
  canStoreKeys,
}: {
  offer: ConnectorOffer;
  projectId: string;
  canStoreKeys: boolean;
}) {
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLeaving(true);
    setError(null);
    try {
      const result = await signInAtSquare(await ownerToken(), projectId);
      if (result.ok) {
        window.location.assign(result.value.url);
        return;
      }
      setError(result.error);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : `Couldn’t open ${offer.name}.`,
      );
    }
    setLeaving(false);
  };

  return (
    <form className={styles["keyForm"]} onSubmit={(e) => void submit(e)}>
      <p className={styles["howTo"]}>{offer.howTo}</p>
      {!canStoreKeys ? <CantStore /> : null}
      {error ? (
        <p className={styles["problem"]} role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={!canStoreKeys || leaving}>
        {leaving ? `Opening ${offer.name}…` : `Sign in at ${offer.name}`}
      </Button>
      <p className={styles["promise"]}>
        <Icon name="lock" size={14} />
        Read-only. Sealed. Remove it any time.
      </p>
    </form>
  );
}

/** The key, pasted in place. It goes to the server once and never comes back. */
function KeyForm({
  offer,
  projectId,
  canStoreKeys,
  onConnected,
}: {
  offer: KeyOffer;
  projectId: string;
  canStoreKeys: boolean;
  onConnected: (label: string, last4: string) => Promise<void>;
}) {
  const [key, setKey] = useState("");
  const [site, setSite] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus({ preventScroll: true });
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (key.trim().length < 8) {
      setError("Paste the key first.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await connectYourSource(await ownerToken(), projectId, {
        connector: offer.connector,
        key: key.trim(),
        site: offer.needsSite ? site.trim() : undefined,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setKey("");
      await onConnected(result.value.label, result.value.last4);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Couldn’t connect it.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className={styles["keyForm"]} onSubmit={(e) => void submit(e)}>
      <label className={styles["line"]}>
        <span className={styles["lineLabel"]}>
          {KEYS[offer.connector].label}
        </span>
        <Input
          ref={field}
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={KEYS[offer.connector].placeholder}
        />
      </label>
      {offer.needsSite ? (
        <label className={styles["line"]}>
          <span className={styles["lineLabel"]}>Site in Plausible</span>
          <Input
            value={site}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setSite(e.target.value)}
            placeholder="example.com"
          />
        </label>
      ) : null}
      <p className={styles["howTo"]}>{offer.howTo}</p>
      {!canStoreKeys ? <CantStore /> : null}
      {error ? (
        <p className={styles["problem"]} role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={!canStoreKeys || saving}>
        {saving ? "Connecting…" : `Connect ${offer.name}`}
      </Button>
      <p className={styles["promise"]}>
        <Icon name="lock" size={14} />
        Read-only. Sealed. Remove it any time.
      </p>
    </form>
  );
}

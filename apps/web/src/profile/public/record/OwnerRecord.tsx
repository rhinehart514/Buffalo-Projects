"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { BackgroundEditor, WantsEditor } from "./Editors";
import styles from "./Record.module.css";
import { RecordPage, type OwnerControls } from "./RecordPage";
import {
  draftBar,
  pageReachesVisitors,
  recordView,
  visitorReads,
  type RecordFacts,
  type WorkFact,
} from "./recordView";
import { TextEditor } from "./Statement";

import { backgroundSchema, type Background } from "@/background/contracts";
import { Button } from "@/components/ui/Button";
import type { BuilderPrivacy } from "@/domain/builderPrivacy";
import { GripVertical } from "@/icons";
import { clientRequest } from "@/lib/http/clientRequest";
import { atLevel, type SharingLevel } from "@/projectImport/model";
import type { Terms, WantKind } from "@/wants/contracts";

/** Every write the owner's page makes, each through the route that owns it. */
export interface OwnerApi {
  saveIdentity(patch: { name?: string; oneLiner?: string }): Promise<void>;
  saveWants(input: {
    wants: readonly WantKind[];
    terms: Terms;
    shown: boolean;
  }): Promise<void>;
  saveBackground(input: {
    text?: string;
    shown?: boolean;
  }): Promise<Background>;
  setSharing(
    repo: string,
    level: SharingLevel,
    team: readonly string[],
  ): Promise<void>;
  setPrivacy(privacy: BuilderPrivacy): Promise<void>;
  /** Hide or show one vouch the person received. */
  setVouchVisible(id: string, visible: boolean): Promise<void>;
}

const JSON_HEADERS = { "content-type": "application/json" };

export const ownerApi: OwnerApi = {
  async saveIdentity(patch) {
    await clientRequest(
      "/api/builder",
      { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(patch) },
      "That didn’t save. Your words are still here.",
    );
  },
  async saveWants(input) {
    await clientRequest(
      "/api/builder/wants",
      { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(input) },
      "That didn’t save. Nothing changed.",
    );
  },
  async saveBackground(input) {
    return backgroundSchema.parse(
      await clientRequest<unknown>(
        "/api/builder/background",
        { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(input) },
        "That didn’t save. Nothing changed.",
      ),
    );
  },
  async setSharing(repo, level, team) {
    await clientRequest(
      "/api/project-import",
      {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({
          repo,
          choice: atLevel({ show: true, team: [...team] }, level),
        }),
      },
      "That didn’t save. Nothing changed.",
    );
  },
  async setVouchVisible(id, visible) {
    await clientRequest(
      `/api/builder/me/vouches/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({ visible }),
      },
      "That didn’t save. Nothing changed.",
    );
  },
  async setPrivacy(privacy) {
    await clientRequest(
      "/api/builder/me/privacy",
      {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ privacy }),
      },
      "Couldn’t publish your page. It’s still only yours.",
    );
  },
};

interface Said {
  readonly id: number;
  readonly text: string;
  readonly undo?: (() => void) | undefined;
}

const SAID_FOR_MS = 8000;
const DRAG_TYPE = "application/x-buffalo-project";

/** What a saved change means for who can read it, in a few words. */
function savedWords(facts: RecordFacts, reaches: boolean): string {
  return pageReachesVisitors(facts) && reaches
    ? "Saved. Visitors see it now."
    : "Saved. Only you can see it.";
}

/**
 * The owner on their own page: every fact editable where it sits, a shelf of
 * their projects not on it yet, and one bar at the foot that publishes the
 * page or shows it as a visitor would. Edits save at once; each can be undone
 * from the line above the bar.
 */
export function OwnerRecord({
  initial,
  extras,
  api = ownerApi,
}: {
  initial: RecordFacts;
  extras?: ReactNode;
  api?: OwnerApi;
}) {
  const [facts, setFacts] = useState(initial);
  const [asVisitor, setAsVisitor] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const [over, setOver] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [nowMs] = useState(() => Date.now());
  const timer = useRef<number | null>(null);
  const factsRef = useRef(facts);
  factsRef.current = facts;

  const say = useCallback((text: string, undo?: () => void) => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
    }
    setSaid({ id: Date.now(), text, undo });
    timer.current = window.setTimeout(() => setSaid(null), SAID_FOR_MS);
  }, []);
  useEffect(
    () => () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }
    },
    [],
  );

  /**
   * Change the page at once, save, and offer Undo. A failed save puts the
   * page back and says so; Undo saves what was there before.
   */
  const change = useCallback(
    async (
      next: (now: RecordFacts) => RecordFacts,
      persist: (facts: RecordFacts) => Promise<void>,
      words: (facts: RecordFacts) => string,
    ) => {
      const before = factsRef.current;
      const after = next(before);
      setFacts(after);
      try {
        await persist(after);
      } catch (failure) {
        setFacts(before);
        say(
          failure instanceof Error && failure.message
            ? failure.message
            : "That didn’t save. Nothing changed.",
        );
        throw failure;
      }
      say(words(after), () => {
        setFacts(before);
        persist(before).then(
          () => say("Put back."),
          () => {
            setFacts(after);
            say("Couldn’t put it back. Try again.");
          },
        );
      });
    },
    [say],
  );

  const wantsInput = (now: RecordFacts) => ({
    wants: now.wants.kinds,
    terms: now.wants.terms,
    shown: now.wants.shown,
  });

  const setWork = useCallback(
    (fact: WorkFact, isPublic: boolean) =>
      change(
        (now) => ({
          ...now,
          work: now.work.map((item) =>
            item.id === fact.id && item.kind === fact.kind
              ? { ...item, isPublic }
              : item,
          ),
        }),
        (now) => {
          const current = now.work.find(
            (item) => item.id === fact.id && item.kind === fact.kind,
          );
          return api.setSharing(
            fact.id,
            current?.isPublic ? "public" : "private",
            current?.team ?? [],
          );
        },
        (now) =>
          isPublic
            ? pageReachesVisitors(now)
              ? `${fact.title} is on your page.`
              : `${fact.title} is on your page. Only you can see it until you publish.`
            : `${fact.title} is back on your shelf.`,
      ).catch(() => undefined),
    [api, change],
  );

  const setVouch = useCallback(
    (fact: WorkFact, isPublic: boolean) =>
      change(
        (now) => ({
          ...now,
          work: now.work.map((item) =>
            item.id === fact.id && item.kind === "vouch"
              ? { ...item, isPublic }
              : item,
          ),
        }),
        (now) =>
          api.setVouchVisible(
            fact.id,
            now.work.find(
              (item) => item.id === fact.id && item.kind === "vouch",
            )?.isPublic === true,
          ),
        (now) =>
          isPublic
            ? pageReachesVisitors(now)
              ? `What ${fact.title} said is on your page.`
              : `What ${fact.title} said is on your page. Only you can see it until you publish.`
            : `What ${fact.title} said is hidden from your page.`,
      ).catch(() => undefined),
    [api, change],
  );

  // Dragging from the shelf onto Work, listened for once on the whole page.
  // Show on page does the same from the keyboard or a tap.
  const pageRef = useRef<HTMLDivElement>(null);
  const setWorkRef = useRef(setWork);
  setWorkRef.current = setWork;
  useEffect(() => {
    const page = pageRef.current;
    if (!page) {
      return undefined;
    }
    const overWork = (event: DragEvent) =>
      event.target instanceof Element &&
      event.target.closest('[data-part="work"]') !== null;
    const holding = (event: DragEvent) =>
      event.dataTransfer?.types.includes(DRAG_TYPE) === true;
    function onDragStart(event: DragEvent) {
      const item =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-shelf-id]")
          : null;
      const id = item?.dataset["shelfId"];
      if (id && event.dataTransfer) {
        event.dataTransfer.setData(DRAG_TYPE, id);
        event.dataTransfer.effectAllowed = "move";
        setDragging(id);
      }
    }
    function onDragOver(event: DragEvent) {
      if (holding(event) && overWork(event)) {
        event.preventDefault();
        if (event.dataTransfer) {
          event.dataTransfer.dropEffect = "move";
        }
        setOver(true);
      } else {
        setOver(false);
      }
    }
    function onDrop(event: DragEvent) {
      setOver(false);
      setDragging(null);
      if (!holding(event) || !overWork(event)) {
        return;
      }
      event.preventDefault();
      const id = event.dataTransfer?.getData(DRAG_TYPE);
      const fact = factsRef.current.work.find(
        (item) => item.kind === "made" && item.id === id,
      );
      if (fact && !fact.isPublic) {
        void setWorkRef.current(fact, true);
      }
    }
    function onDragEnd() {
      setOver(false);
      setDragging(null);
    }
    page.addEventListener("dragstart", onDragStart);
    page.addEventListener("dragover", onDragOver);
    page.addEventListener("drop", onDrop);
    page.addEventListener("dragend", onDragEnd);
    return () => {
      page.removeEventListener("dragstart", onDragStart);
      page.removeEventListener("dragover", onDragOver);
      page.removeEventListener("drop", onDrop);
      page.removeEventListener("dragend", onDragEnd);
    };
  }, []);

  const controls: OwnerControls = {
    saveName: (name) =>
      change(
        (now) => ({ ...now, name }),
        (now) => api.saveIdentity({ name: now.name }),
        (now) => savedWords(now, true),
      ),
    oneLinerEdit: {
      label: "your one-liner",
      render: (done) => (
        <TextEditor
          label="Your one-liner"
          value={facts.oneLiner ?? ""}
          maxLength={280}
          hint="What you make, know or are working toward."
          onSave={(oneLiner) =>
            change(
              (now) => ({ ...now, oneLiner: oneLiner || null }),
              (now) => api.saveIdentity({ oneLiner: now.oneLiner ?? "" }),
              (now) => savedWords(now, true),
            )
          }
          onDone={done}
        />
      ),
    },
    wantsEdit: {
      label: "what you're after",
      render: (done) => (
        <WantsEditor
          kinds={facts.wants.kinds}
          terms={facts.wants.terms}
          onSave={({ kinds, terms }) =>
            change(
              (now) => ({
                ...now,
                wants: {
                  ...now.wants,
                  kinds,
                  terms,
                  saidAt: new Date().toISOString(),
                },
              }),
              (now) => api.saveWants(wantsInput(now)),
              (now) => savedWords(now, now.wants.shown),
            )
          }
          onDone={done}
        />
      ),
    },
    toggleWants: () => {
      void change(
        (now) => ({ ...now, wants: { ...now.wants, shown: !now.wants.shown } }),
        (now) => api.saveWants(wantsInput(now)),
        (now) =>
          now.wants.shown
            ? pageReachesVisitors(now)
              ? "What you’re after is on your page."
              : "What you’re after is on your page. Only you can see it until you publish."
            : "What you’re after is only yours now.",
      ).catch(() => undefined);
    },
    rolesEdit: {
      label: "your past roles",
      render: (done) => (
        <BackgroundEditor
          lines={facts.roles.lines}
          onSave={async (text) => {
            const before = factsRef.current.roles;
            const kept = await api.saveBackground({ text });
            const apply = (background: Background) =>
              setFacts((now) => ({
                ...now,
                roles: {
                  list: background.roles,
                  lines: background.lines,
                  shown: background.shown,
                  saidAt: background.saidAt,
                },
              }));
            apply(kept);
            say(
              `Kept ${kept.roles.length === 1 ? "1 role" : `${kept.roles.length} roles`} from ${kept.lines.length === 1 ? "1 line" : `${kept.lines.length} lines`}.`,
              () => {
                api
                  .saveBackground({ text: before.lines.join("\n") })
                  .then((back) => {
                    apply(back);
                    say("Put back.");
                  })
                  .catch(() => say("Couldn’t put it back. Try again."));
              },
            );
          }}
          onDone={done}
        />
      ),
    },
    toggleRoles: () => {
      void change(
        (now) => ({ ...now, roles: { ...now.roles, shown: !now.roles.shown } }),
        (now) =>
          api.saveBackground({ shown: now.roles.shown }).then(() => undefined),
        (now) =>
          now.roles.shown
            ? pageReachesVisitors(now)
              ? "Your past roles are on your page."
              : "Your past roles are on your page. Only you can see them until you publish."
            : "Your past roles are hidden from your page.",
      ).catch(() => undefined);
    },
    toggleWork: (statementId) => {
      const fact = facts.work.find(
        (item) => `${item.kind}:${item.id}` === statementId,
      );
      if (fact?.kind === "made") {
        void setWork(fact, !fact.isPublic);
      } else if (fact?.kind === "vouch" && !fact.held) {
        void setVouch(fact, !fact.isPublic);
      }
    },
    dropOver: over,
    hiddenProjects: facts.hiddenProjects,
  };

  async function publish() {
    setPublishing(true);
    try {
      await change(
        (now) => ({ ...now, privacy: "public" }),
        (now) => api.setPrivacy(now.privacy),
        (now) =>
          now.profilesOpen
            ? "Published. Anyone can open your page now."
            : "Set to public. Visitors can’t open profiles yet; yours opens when they do.",
      );
    } catch {
      // `change` already put the page back and said why.
    } finally {
      setPublishing(false);
    }
  }

  const view = useMemo(
    () => recordView(facts, asVisitor ? "visitor" : "owner"),
    [facts, asVisitor],
  );
  const bar = draftBar(facts);
  const reads = visitorReads(facts);

  const rail = asVisitor ? (
    extras
  ) : (
    <>
      <section className={styles["shelf"]} aria-labelledby="record-shelf">
        <div className={styles["plateHead"]}>
          <h2 className={styles["plateTitle"]} id="record-shelf">
            Your shelf
          </h2>
          <p className={styles["plateNote"]}>
            Your projects that aren&rsquo;t on your page. Only you see them
            until you drag one onto it or press Show on page.
          </p>
        </div>
        {view.shelf.length > 0 ? (
          <ul className={styles["statements"]}>
            {view.shelf.map((fact) => (
              <li
                key={fact.id}
                className={styles["shelfItem"]}
                draggable
                data-shelf-id={fact.id}
                data-dragging={dragging === fact.id ? "" : undefined}
              >
                <GripVertical
                  aria-hidden="true"
                  size={16}
                  className={styles["grip"]}
                />
                <p className={styles["repo"]} title={fact.id}>
                  {fact.source.by === "github" ? fact.id : fact.title}
                </p>
                <div className={styles["shelfMeta"]}>
                  <span>
                    {[fact.detail, "only you"].filter(Boolean).join(" · ")}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label={`Show ${fact.title} on your page`}
                    onClick={() => void setWork(fact, true)}
                  >
                    Show on page
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles["quiet"]}>
            Everything you keep is on your page.{" "}
            <a href="/app/import">Bring in more from GitHub</a>
          </p>
        )}
      </section>
      <section className={styles["plate"]} aria-labelledby="record-reads">
        <div className={styles["plateHead"]}>
          <h2 className={styles["plateTitle"]} id="record-reads">
            How visitors read it
          </h2>
        </div>
        <p className={styles["quiet"]}>
          {pageReachesVisitors(facts)
            ? `Anyone with the address sees ${reads.join(", ")}. Nothing else on this page reaches them.`
            : `Right now no one but you can open this page. Once it’s public, a visitor sees ${reads.join(", ")}.`}
        </p>
      </section>
      {extras}
    </>
  );

  return (
    <div ref={pageRef} data-instrument="">
      <div>
        <RecordPage
          view={view}
          nowMs={nowMs}
          owner={asVisitor ? undefined : controls}
          rail={rail}
        />
      </div>
      <div className={styles["sayHolder"]} role="status" aria-live="polite">
        {said ? (
          <div className={styles["said"]} key={said.id}>
            <span>{said.text}</span>
            {said.undo ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={styles["barMove"]}
                onClick={() => said.undo?.()}
              >
                Undo
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div
        className={styles["bar"]}
        role="region"
        aria-label="Your page, only you see this bar"
      >
        <div className={styles["barWords"]}>
          <p className={styles["barTitle"]}>
            {asVisitor
              ? "Viewing as a visitor"
              : (bar?.title ?? "Your page is public")}
          </p>
          <p className={styles["barDetail"]}>
            {asVisitor
              ? "This is everything a visitor can read here."
              : (bar?.detail ??
                "Edits reach visitors as soon as you make them. Each one can be undone.")}
          </p>
        </div>
        <div className={styles["barMoves"]}>
          <Button
            type="button"
            variant="ghost"
            className={styles["barMove"]}
            aria-pressed={asVisitor}
            onClick={() => setAsVisitor((now) => !now)}
          >
            {asVisitor ? "Back to editing" : "View as visitor"}
          </Button>
          {bar?.canPublish ? (
            <Button
              type="button"
              variant="primary"
              className={styles["publish"]}
              status={publishing ? "pending" : undefined}
              onClick={() => void publish()}
            >
              Publish
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

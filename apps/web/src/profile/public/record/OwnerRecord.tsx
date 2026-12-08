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
      "Couldn’t publish your page. Only you can see it.",
    );
  },
};

interface Said {
  readonly id: number;
  readonly text: string;
  readonly undo?: (() => void) | undefined;
}

/**
 * Who reads something the owner just put on their page. While pages are
 * closed nothing is public and there is nothing to publish, so it says only
 * that.
 */
function onlyYou(facts: RecordFacts, what: "it" | "them"): string {
  return facts.profilesOpen
    ? `Only you can see ${what} until you publish.`
    : `Only you can see ${what}.`;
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
 * The owner on their own page: every fact editable where it sits, their
 * projects not on it yet down the side, and at the end of the crumbs where
 * the page stands with its two moves: show it as a visitor would, and
 * publish it. Edits save at once; each can be undone from the line that
 * says so.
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
              : `${fact.title} is on your page. ${onlyYou(now, "it")}`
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
              : `What ${fact.title} said is on your page. ${onlyYou(now, "it")}`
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
              : `What you’re after is on your page. ${onlyYou(now, "it")}`
            : "What you’re after isn’t on your page now.",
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
              : `Your past roles are on your page. ${onlyYou(now, "them")}`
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
        () => "Published. Anyone can open your page now.",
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

  const rail = asVisitor ? (
    extras
  ) : (
    <>
      {view.shelf.length > 0 ? (
        <section className={styles["shelf"]} aria-labelledby="record-shelf">
          <h2 className={styles["shelfTitle"]} id="record-shelf">
            Not on your page
          </h2>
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
                <span className={styles["repo"]}>
                  {fact.source.by === "github" ? fact.id : fact.title}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Show ${fact.title} on your page`}
                  onClick={() => void setWork(fact, true)}
                >
                  Show
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {extras}
    </>
  );

  // Where the page stands and the owner's two moves, at the end of the
  // crumbs: never a bar over the page.
  const actions = (
    <div
      className={styles["moves"]}
      role="region"
      aria-label="Your page, only you see this"
    >
      {asVisitor ? null : bar ? (
        <span className={styles["state"]}>{bar.title}</span>
      ) : (
        <span className={styles["state"]}>Public</span>
      )}
      <Button
        type="button"
        variant={asVisitor ? "secondary" : "ghost"}
        size="sm"
        aria-pressed={asVisitor}
        onClick={() => setAsVisitor((now) => !now)}
      >
        {asVisitor ? "Back to editing" : "View as visitor"}
      </Button>
      {bar?.canPublish && !asVisitor ? (
        <Button
          type="button"
          variant="primary"
          size="sm"
          status={publishing ? "pending" : undefined}
          onClick={() => void publish()}
        >
          Publish
        </Button>
      ) : null}
    </div>
  );

  return (
    <div ref={pageRef}>
      <RecordPage
        view={view}
        nowMs={nowMs}
        owner={asVisitor ? undefined : controls}
        rail={rail}
        actions={actions}
        notice={
          asVisitor
            ? "Viewing as a visitor: this is everything they can read here."
            : bar?.detail
        }
      />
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
    </div>
  );
}

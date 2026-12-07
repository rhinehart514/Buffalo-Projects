"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { KeysSheet } from "./chrome/KeysSheet";
import { Find } from "./Find";
import { shortcutAllowed } from "./keys";
import { projectPath } from "./paths";
import { NAME_MAX } from "./ProjectNaming";
import type { TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";
import styles from "./WorkspaceList.module.css";
import { listRows } from "./WorkspaceModel";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Thumb } from "@/components/ui/Thumb";
import { Tooltip } from "@/components/ui/Tooltip";
import { ClientRequestError } from "@/lib/http/clientRequest";

/**
 * A blank row at the top of the list: type a name, Enter makes the project
 * and opens its page. Escape, or leaving it empty, puts it away.
 */
function NewRow({
  actions,
  onDone,
  stays,
}: {
  actions: ProfileActions;
  onDone: () => void;
  /** With nothing in the list this row is the way in, so it never goes away. */
  stays: boolean;
}) {
  const router = useRouter();
  const field = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => field.current?.focus(), []);

  function putAway() {
    setName("");
    setProblem(null);
    if (!stays) {
      onDone();
    }
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || busy) {
      if (!trimmed) {
        putAway();
      }
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const added = await actions.addNamed({ name: trimmed });
      say({
        text: added.existing
          ? `${added.name} was already here.`
          : `${added.name} added. Only you can see it.`,
        irreversible: true,
      });
      setName("");
      onDone();
      router.push(projectPath(added));
    } catch (failure) {
      setProblem(
        failure instanceof ClientRequestError
          ? failure.message
          : "Couldn’t add it. Try again.",
      );
      field.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  return (
    <li>
      <form onSubmit={(event) => void create(event)} className={styles["new"]}>
        <Input
          ref={field}
          value={name}
          maxLength={NAME_MAX}
          placeholder="Name it"
          aria-label="New project name"
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? "workspace-new-problem" : undefined}
          aria-busy={busy || undefined}
          readOnly={busy}
          autoComplete="off"
          spellCheck={false}
          className="h-10 min-w-0 flex-1"
          onChange={(event) => {
            setName(event.target.value);
            setProblem(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !busy) {
              // The project beside the list would take Escape as "go back".
              event.nativeEvent.stopPropagation();
              putAway();
            }
          }}
          onBlur={() => {
            if (!name.trim() && !busy) {
              putAway();
            }
          }}
        />
        {busy ? <span className={styles["adding"]}>Adding</span> : null}
      </form>
      {problem ? (
        <p
          id="workspace-new-problem"
          role="alert"
          className={styles["problem"]}
        >
          {problem}
        </p>
      ) : null}
    </li>
  );
}

/**
 * Projects, the workspace's list: one row a project, its picture, its name
 * and under it where it stands and what last moved it. `+` names a new one in
 * place. j and k walk the rows, n starts a new one, / finds, ? lists the keys.
 */
export function WorkspaceList({
  model,
  actions,
  openId,
  heading,
  startNew = false,
}: {
  model: TableModel;
  actions: ProfileActions;
  /** The row whose project is open beside the list. */
  openId?: string | undefined;
  /** h1 when the list is the page; h2 beside a project, whose name is the h1. */
  heading: "h1" | "h2";
  /** /app?new=1: open with the new row ready. */
  startNew?: boolean;
}) {
  const rows = listRows(model.rows);
  const [naming, setNaming] = useState(startNew);
  const [keysOpen, setKeysOpen] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const empty = rows.length === 0;
  const Heading = heading;

  useEffect(() => {
    function step(by: 1 | -1) {
      const links = [
        ...(list.current?.querySelectorAll<HTMLElement>(
          "[data-workspace-row]",
        ) ?? []),
      ];
      const active = document.activeElement;
      let at = links.findIndex((link) => link === active);
      if (at < 0) {
        at = links.findIndex((link) => link.hasAttribute("aria-current"));
        // Nothing focused yet: the first press lands on the open row, or the first.
        links[Math.max(0, at)]?.focus();
        return;
      }
      links[Math.min(links.length - 1, Math.max(0, at + by))]?.focus();
    }
    function onKey(event: KeyboardEvent) {
      if (!shortcutAllowed(event)) {
        return;
      }
      const inList =
        document.activeElement instanceof Node &&
        Boolean(list.current?.contains(document.activeElement));
      if (event.key === "j" || (event.key === "ArrowDown" && inList)) {
        event.preventDefault();
        step(1);
      } else if (event.key === "k" || (event.key === "ArrowUp" && inList)) {
        event.preventDefault();
        step(-1);
      } else if (event.key === "n" && !event.shiftKey) {
        event.preventDefault();
        setNaming(true);
      } else if (event.key === "?") {
        event.preventDefault();
        setKeysOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <nav aria-label="Projects" className={styles["list"]}>
      <div className={styles["head"]}>
        <Heading className={styles["title"]}>Projects</Heading>
        <div className={styles["tools"]}>
          {empty ? null : (
            <Tooltip label="Every project by its checks">
              <ButtonLink
                variant="ghost"
                size="sm"
                render={<Link href="/app?display=results" />}
              >
                Results
              </ButtonLink>
            </Tooltip>
          )}
          <Tooltip label="New project (n)">
            <Button
              variant="ghost"
              size="sm"
              aria-label="New project"
              aria-keyshortcuts="n"
              aria-expanded={naming || empty}
              onClick={() => setNaming(true)}
            >
              <Icon name="plus" size={14} />
              New
            </Button>
          </Tooltip>
        </div>
      </div>
      <div className={styles["find"]}>
        <Find
          model={model}
          selection={false}
          onAction={(action) => {
            if (action === "new-project") {
              setNaming(true);
            }
          }}
        />
      </div>
      <ul ref={list} className={styles["rows"]}>
        {naming || empty ? (
          <NewRow
            actions={actions}
            stays={empty}
            onDone={() => setNaming(false)}
          />
        ) : null}
        {rows.map((row) => {
          const current = row.id === openId;
          return (
            <li key={row.id}>
              <Link
                href={projectPath(row)}
                data-workspace-row=""
                aria-current={current ? "page" : undefined}
                className={styles["row"]}
              >
                <Thumb
                  name={row.name}
                  picture={row.picture}
                  mark={row.icon}
                  size="cover"
                />
                <span className={styles["words"]}>
                  <span className={styles["name"]}>{row.name}</span>
                  {row.needsYou ? (
                    <span className={styles["stage"]} data-tone="yours">
                      Needs you
                    </span>
                  ) : row.product ? (
                    <span className={styles["stage"]}>{row.product.line}</span>
                  ) : null}
                </span>
                {row.owner ? <Face person={row.owner} size={18} /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className={styles["foot"]}>
        <KeysSheet open={keysOpen} onOpenChange={setKeysOpen} />
      </div>
    </nav>
  );
}

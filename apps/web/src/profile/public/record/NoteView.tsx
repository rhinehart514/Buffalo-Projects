import styles from "./Record.module.css";

import { Audience } from "@/components/patterns/Audience";
import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailSection,
} from "@/components/patterns/Detail";
import type { SharedNotePage } from "@/projectRecord/shareLinks";
import { formatBuffaloDate } from "@/time/buffaloDate";

/**
 * One shared note (12/18), as someone its owner sent it to reads it: the
 * project's name, the note, who wrote it and its links. Nothing else of the
 * project crosses to the page, and nothing says who its owner is.
 */
export function NoteView({ note }: { note: SharedNotePage }) {
  const by =
    note.by.kind === "agent"
      ? `${note.by.label} (an agent)`
      : "The project's owner";
  return (
    <DetailPage
      trail={[{ label: "Sent to you" }, { label: note.projectName }]}
      side={
        <DetailProperties>
          <DetailProperty label="Who sees this">
            <Audience kind="link" />
          </DetailProperty>
          <DetailProperty label="Written by">{by}</DetailProperty>
          <DetailProperty label="Shared">
            {formatBuffaloDate(note.createdAt, { month: "short" })}
          </DetailProperty>
        </DetailProperties>
      }
    >
      <DetailHead title={note.projectName} />
      <p className={styles["note"]}>{note.text}</p>
      {note.links.length > 0 ? (
        <DetailSection id="links" title="Links" count={note.links.length}>
          {/* Links someone typed: never followed, and no referrer leaves. */}
          <ul className={styles["noteLinks"]}>
            {note.links.map((link) => (
              <li key={link.url}>
                <a
                  href={link.url}
                  rel="nofollow noopener noreferrer"
                  target="_blank"
                  className={styles["link"]}
                >
                  {link.name ?? link.url}
                </a>
                <span className={styles["meta"]}>
                  {new URL(link.url).hostname}
                </span>
              </li>
            ))}
          </ul>
        </DetailSection>
      ) : null}
    </DetailPage>
  );
}

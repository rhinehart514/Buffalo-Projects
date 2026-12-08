"use client";

import { NuqsAdapter } from "nuqs/adapters/next/app";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import {
  addRepository,
  repositoryCandidates,
  setContact,
  setProjectPublic,
  type ContactChoice,
} from "./ownerActions";
import { deleteProjectLater, ownerToken } from "./ownerClient";
import styles from "./Record.module.css";
import { byStage, STAGE, STAGE_SECTION } from "./words";

import { Link } from "@/components/common/Link";
import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailSection,
} from "@/components/patterns/Detail";
import { Empty } from "@/components/patterns/Empty";
import {
  Grid,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { initials } from "@/components/ui/initials";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { StatusWord } from "@/components/ui/StatusWord";
import { Switch } from "@/components/ui/Switch";
import { Thumb } from "@/components/ui/Thumb";
import { checkedAgo } from "@/profile/public/components/checkedAgo";
import type {
  BuilderPage,
  ContactLink,
  ProjectView,
  PublicBuilder,
} from "@/projectRecord/publicRead";
import type { RepoCandidate } from "@/projectRecord/store";

export interface OwnerControls {
  /** Read the owner's page again after a change the server made. */
  readonly reload: () => Promise<void>;
  /** Public pages are open; while they're closed a project leaves only by link. */
  readonly publicOpen: boolean;
}

type Column = "project" | "stage" | "checked" | "public";

const COLUMNS: readonly GridColumn<Column>[] = [
  { key: "project", header: "Project", width: "fill", phone: "title" },
  { key: "stage", header: "Stage", width: "sm", phone: "side" },
  { key: "checked", header: "Last change", width: "md", phone: "meta" },
];
const OWNER_COLUMNS: readonly GridColumn<Column>[] = [
  ...COLUMNS,
  { key: "public", header: "Public", width: "xs", phone: "meta" },
];
/** While pages aren't public, the owner's column holds only Delete. */
const PRIVATE_OWNER_COLUMNS: readonly GridColumn<Column>[] = [
  ...COLUMNS,
  { key: "public", header: "", width: "xs", phone: "meta" },
];

const CONTACT_WORD: Readonly<Record<ContactLink["kind"], string>> = {
  email: "Email",
  site: "Site",
  social: "Profile",
};

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

function host(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "mailto:"
      ? parsed.pathname
      : `${parsed.hostname.replace(/^www\./u, "")}${parsed.pathname === "/" ? "" : parsed.pathname}`;
  } catch {
    return url;
  }
}

/**
 * A builder's page: who they are, how to reach them if they chose a way, and
 * their projects, each with its Stage and when a source last changed it. The
 * owner reads the same page with its controls in place: no separate board.
 */
export function BuilderView({
  page,
  owner = null,
}: {
  page: BuilderPage;
  owner?: OwnerControls | null;
}) {
  const { builder } = page;
  const [projects, setProjects] = useState(page.projects);
  const [contact, setContactShown] = useState(builder.contact);
  useEffect(() => setProjects(page.projects), [page.projects]);
  useEffect(() => setContactShown(builder.contact), [builder.contact]);

  const shown = owner
    ? projects
    : projects.filter((project) => project.visibility === "public");

  async function flip(project: ProjectView, makePublic: boolean) {
    const before = projects;
    setProjects((all) =>
      all.map((p) =>
        p.id === project.id
          ? { ...p, visibility: makePublic ? "public" : "private" }
          : p,
      ),
    );
    const result = await setProjectPublic(
      await ownerToken(),
      project.id,
      makePublic,
    ).catch(() => ({ ok: false as const, error: "Couldn’t change that." }));
    if (!result.ok) {
      setProjects(before);
      failed(result.error);
      return;
    }
    say({
      look: "toast",
      tone: "done",
      text: makePublic
        ? `${project.name} is public`
        : `${project.name} is private`,
      undo: () => void flip(project, !makePublic),
    });
  }

  function remove(project: ProjectView) {
    const before = projects;
    setProjects((all) => all.filter((p) => p.id !== project.id));
    const later = deleteProjectLater(project.id);
    say({
      look: "toast",
      tone: "done",
      text: `${project.name} deleted`,
      detail: "Its sources can be added again.",
      undo: () => {
        later.undo();
        setProjects(before);
      },
    });
    later.done.catch(() => {
      setProjects(before);
      failed(`Couldn’t delete ${project.name}.`);
    });
  }

  const rowOf = (project: (typeof shown)[number]): GridRow<Column> => {
    const cells: Record<Column, ReactNode> = {
      project: (
        <span className={styles["projectCell"]}>
          <Link href={project.path} className={styles["projectName"]}>
            {project.name}
          </Link>
          {project.description ? (
            <span className={styles["projectLine"]}>{project.description}</span>
          ) : null}
        </span>
      ),
      stage: (
        <StatusWord status={STAGE[project.stage].tone}>
          {STAGE[project.stage].word}
        </StatusWord>
      ),
      checked: checkedAgo(project.lastSourcedAt),
      public: owner ? (
        <span className={styles["ownerCell"]}>
          {owner.publicOpen ? (
            <Switch
              checked={project.visibility === "public"}
              label={`Show ${project.name} to everyone`}
              onChange={(next) => void flip(project, next)}
            />
          ) : null}
          <Button
            variant="ghost"
            size="xs"
            aria-label={`Delete ${project.name}`}
            onClick={() => remove(project)}
          >
            Delete
          </Button>
        </span>
      ) : null,
    };
    return {
      id: project.id,
      label: project.name,
      href: project.path,
      pictures: {
        project: (
          <Thumb name={project.name} picture={project.picture} size="row" />
        ),
      },
      cells,
    };
  };
  const sections = byStage(shown);

  return (
    <DetailPage
      trail={
        owner
          ? [{ label: "Your projects" }]
          : [{ label: "Builders", href: "/builders" }, { label: builder.name }]
      }
      side={
        <Side
          builder={builder}
          contact={contact}
          owner={owner}
          onContact={setContactShown}
        />
      }
    >
      <DetailHead title={builder.name} lede={builder.bio}>
        <span className={styles["face"]}>
          <Face
            size={56}
            person={{
              name: builder.name,
              initials: initials(builder.name),
              photo: builder.avatarUrl,
            }}
          />
        </span>
      </DetailHead>
      {owner ? (
        <DetailSection id="add" title="Add a project">
          <AddProject owner={owner} />
          {shown.length === 0 ? (
            <p className={styles["quiet"]}>
              Paste a repository or site above, or pick one of yours. Only you
              see it; share a project by its link when you want someone to.
            </p>
          ) : null}
        </DetailSection>
      ) : null}
      {sections.map((section) => (
        <DetailSection
          key={section.stage}
          id={section.stage}
          title={STAGE_SECTION[section.stage].title}
          count={section.items.length}
        >
          <NuqsAdapter>
            <Grid
              label={STAGE_SECTION[section.stage].title}
              columns={
                owner
                  ? owner.publicOpen
                    ? OWNER_COLUMNS
                    : PRIVATE_OWNER_COLUMNS
                  : COLUMNS
              }
              rows={section.items.map(rowOf)}
            />
          </NuqsAdapter>
        </DetailSection>
      ))}
      {!owner && shown.length === 0 ? (
        <DetailSection id="projects" title="Projects">
          <Empty title="No public projects yet." size="sm" />
        </DetailSection>
      ) : null}
    </DetailPage>
  );
}

function contactOptions(
  builder: PublicBuilder,
): readonly { value: string; label: string; choice: ContactChoice }[] {
  const { links } = builder;
  return [
    { value: "none", label: "No contact", choice: { kind: "none" } },
    { value: "email", label: "My email", choice: { kind: "email" } },
    ...(links.website
      ? [
          {
            value: "site",
            label: `Site · ${host(links.website)}`,
            choice: { kind: "site", url: links.website } as const,
          },
        ]
      : []),
    ...(
      [
        ["github", "GitHub", links.github],
        ["linkedin", "LinkedIn", links.linkedin],
        ["twitter", "X", links.twitter],
      ] as const
    ).flatMap(([value, label, url]) =>
      url ? [{ value, label, choice: { kind: "social", url } as const }] : [],
    ),
  ];
}

function Side({
  builder,
  contact,
  owner,
  onContact,
}: {
  builder: PublicBuilder;
  contact: ContactLink | null;
  owner: OwnerControls | null;
  onContact: (contact: ContactLink | null) => void;
}) {
  const [saving, setSaving] = useState(false);
  const options = contactOptions(builder);
  const current =
    contact === null
      ? "none"
      : contact.kind === "email"
        ? "email"
        : (options.find(
            (option) =>
              option.choice.kind === contact.kind &&
              "url" in option.choice &&
              option.choice.url === contact.url,
          )?.value ?? "none");

  async function choose(value: string) {
    const option = options.find((candidate) => candidate.value === value);
    if (!option) {
      return;
    }
    setSaving(true);
    const result = await setContact(await ownerToken(), option.choice).catch(
      () => ({ ok: false as const, error: "Couldn’t change your contact." }),
    );
    setSaving(false);
    if (!result.ok) {
      failed(result.error);
      return;
    }
    onContact(result.value);
    say({
      look: "toast",
      tone: "done",
      text: result.value ? "Visitors can reach you there" : "Contact hidden",
      irreversible: true,
    });
  }

  return (
    <>
      <DetailProperties title="Reach">
        <DetailProperty label="Contact">
          {owner ? (
            <NativeSelect
              aria-label="How visitors reach you"
              value={current}
              disabled={saving}
              onChange={(event) => void choose(event.target.value)}
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          ) : contact ? (
            <a href={contact.url} rel="me noopener" className={styles["link"]}>
              {CONTACT_WORD[contact.kind]} · {host(contact.url)}
            </a>
          ) : (
            <span className={styles["quiet"]}>Not shown</span>
          )}
        </DetailProperty>
        {builder.place ? (
          <DetailProperty label="Where">
            <a
              href={builder.place.source}
              rel="noopener"
              className={styles["link"]}
              title={`Per ${host(builder.place.source)}, checked ${builder.place.checkedAt.slice(0, 10)}`}
            >
              {builder.place.text}
            </a>
          </DetailProperty>
        ) : null}
        {builder.links.github ? (
          <DetailProperty label="GitHub">
            <a
              href={builder.links.github}
              rel="me noopener"
              className={styles["link"]}
            >
              {host(builder.links.github)}
            </a>
          </DetailProperty>
        ) : null}
      </DetailProperties>
      <DetailProperties title="For agents">
        <DetailProperty label="JSON">
          <a href={`${builder.path}/json`} className={styles["link"]}>
            {builder.path}/json
          </a>
        </DetailProperty>
      </DetailProperties>
    </>
  );
}

/**
 * Add a project the way it was first made: paste a repository and it is
 * read right away, or tap one of your own repositories that isn't on a
 * project yet. Every one starts private.
 */
function AddProject({ owner }: { owner: OwnerControls }) {
  const [address, setAddress] = useState("");
  const [working, setWorking] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<readonly RepoCandidate[]>([]);

  useEffect(() => {
    let live = true;
    void ownerToken()
      .then(repositoryCandidates)
      .then((result) => {
        if (live && result.ok) {
          setCandidates(result.value.slice(0, 6));
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  async function add(repo: string) {
    setWorking(repo);
    const result = await addRepository(await ownerToken(), repo).catch(() => ({
      ok: false as const,
      error: "Couldn’t add it.",
    }));
    setWorking(null);
    if (!result.ok) {
      failed(result.error);
      return;
    }
    setAddress("");
    setCandidates((all) => all.filter((c) => c.fullName !== repo));
    say({
      look: "toast",
      tone: "done",
      text: "Added. Only you can see it.",
      irreversible: true,
    });
    await owner.reload();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const repo = address.trim();
    if (repo) {
      void add(repo);
    }
  }

  return (
    <div className={styles["add"]}>
      <form className={styles["addForm"]} onSubmit={submit}>
        <Input
          aria-label="Add a repository or site"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="github.com/you/project or yoursite.com"
          maxLength={500}
          disabled={working !== null}
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={!address.trim() || working !== null}
          status={working === address.trim() && working ? "pending" : "idle"}
          working="Reading"
        >
          Add
        </Button>
      </form>
      {candidates.length > 0 ? (
        <ul className={styles["candidates"]} aria-label="Your repositories">
          {candidates.map((candidate) => (
            <li key={candidate.fullName}>
              <Button
                variant="outline"
                size="sm"
                disabled={working !== null}
                status={working === candidate.fullName ? "pending" : "idle"}
                working="Reading"
                onClick={() => void add(candidate.fullName)}
              >
                + {candidate.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

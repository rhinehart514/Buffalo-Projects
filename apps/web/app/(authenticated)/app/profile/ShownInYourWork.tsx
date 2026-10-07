"use client";
import { Link } from "next-view-transitions";
import { useId, useState } from "react";

import styles from "./Skills.module.css";

import { Button } from "@/components/ui/Button";
import { RadioChoiceCard, RadioChoiceGroup } from "@/components/ui/ChoiceCard";
import { ArrowRight, Check, CheckCircle, Lock, Sparkle } from "@/icons";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import type {
  OwnSkillsView,
  SettableSkillAudience,
  ShownSkill,
  SkillAudience,
  SkillCommand,
  SkillEvidenceLine,
  SuggestedSkill,
} from "@/projects/skills";

export type RunSkillCommand = (command: SkillCommand) => Promise<boolean>;

const DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

function lineMeta(line: SkillEvidenceLine): string {
  const parts = [DATE.format(new Date(line.occurredAt))];
  parts.push(
    line.entryVisibility === "public" ? "public entry" : "private entry",
  );
  if (line.support === "project-listed") {
    parts.push("your project lists it");
  }
  return parts.join(" · ");
}

function Quote({ line }: { line: SkillEvidenceLine }) {
  return (
    <figure className={styles["quote"]}>
      <blockquote>“{line.line}”</blockquote>
      <figcaption>{lineMeta(line)}</figcaption>
    </figure>
  );
}

/**
 * Your Skills, read from your own work. Suggestions are private to you until
 * you confirm them; a Shown skill is seen only by the groups you pick, and
 * only through entries those people can already see.
 */
export function ShownInYourWork({
  skills,
  onCommand,
}: {
  skills: OwnSkillsView | null;
  onCommand: RunSkillCommand;
}) {
  if (!skills) {
    return (
      <section className={styles["column"]} aria-labelledby="shown-heading">
        <h3 id="shown-heading" className={styles["heading"]}>
          Shown in your work
        </h3>
        <p className={styles["muted"]} role="status">
          Your skills couldn’t load right now. Your work is safe; reload to try
          again.
        </p>
      </section>
    );
  }
  if (skills.entriesRead === 0) {
    return <FirstUse />;
  }

  const empty =
    skills.shown.length === 0 &&
    skills.suggested.length === 0 &&
    skills.unsupported.length === 0;

  return (
    <section className={styles["column"]} aria-labelledby="shown-heading">
      <div className={styles["columnHead"]}>
        <h3 id="shown-heading" className={styles["heading"]}>
          Shown in your work
        </h3>
        <small className={styles["muted"]}>
          From {skills.entriesRead}{" "}
          {skills.entriesRead === 1 ? "entry" : "entries"}
          {skills.projectsRead > 0
            ? ` in ${skills.projectsRead} ${skills.projectsRead === 1 ? "project" : "projects"}`
            : ""}
        </small>
      </div>
      <p className={styles["lede"]}>
        <Lock size={14} aria-hidden /> Read from your work entries. Only you see
        what we found until you confirm it, and nothing is public until you
        share it.
      </p>
      <ul className={styles["list"]}>
        {skills.shown.map((skill) => (
          <li key={skill.skill}>
            <ShownCard skill={skill} onCommand={onCommand} />
          </li>
        ))}
        {skills.suggested.map((skill) => (
          <li key={skill.skill}>
            <SuggestionCard skill={skill} onCommand={onCommand} />
          </li>
        ))}
      </ul>
      {empty ? (
        <p className={styles["nothing"]}>
          No skill from Buffalo’s job vocabulary shows in your entries yet. Say
          what you did in a sentence, like “Soldered the sensor board” or
          “Cleaned the sign-in data in Excel”, and it shows up here.
        </p>
      ) : null}
      {skills.unsupported.length > 0 ? (
        <p className={styles["muted"]}>
          No current line supports{" "}
          {skills.unsupported.map((item) => item.label).join(", ")}, so nobody
          sees {skills.unsupported.length === 1 ? "it" : "them"} until an entry
          shows {skills.unsupported.length === 1 ? "it" : "them"} again.
        </p>
      ) : null}
      {skills.dismissed.length > 0 ? (
        <details className={styles["dismissed"]}>
          <summary>
            You said “Not me” to {skills.dismissed.length}{" "}
            {skills.dismissed.length === 1 ? "suggestion" : "suggestions"}
          </summary>
          <ul>
            {skills.dismissed.map((item) => (
              <li key={`${item.skill}:${item.entryId}`}>
                <span>
                  <strong>{item.label}</strong>
                  {item.line
                    ? ` · “${item.line}”`
                    : " · entry no longer has this line"}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    void onCommand({
                      action: "undismiss",
                      skill: item.skill,
                      entryId: item.entryId,
                    })
                  }
                >
                  Undo
                </Button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

function FirstUse() {
  return (
    <section className={styles["column"]} aria-labelledby="shown-heading">
      <small className={styles["eyebrow"]}>Shown in your work</small>
      <h3 id="shown-heading" className={styles["heading"]}>
        Your profile builds itself from your work.
      </h3>
      <p className={styles["lede"]}>
        Bring one thing you’re working on. We’ll read it for the skills Buffalo
        jobs ask for, and show you each one before anyone else sees it.
      </p>
      <ul className={styles["steps"]}>
        <li>
          <Link href="/app" className={styles["step"]}>
            <span>
              <strong>Write what you did today</strong>
              <small>One sentence is enough</small>
            </span>
            <ArrowRight size={16} aria-hidden />
          </Link>
        </li>
        <li>
          <Link href={WEEKLY_COHORT_NIGHT.path} className={styles["step"]}>
            <span>
              <strong>
                Come {WEEKLY_COHORT_NIGHT.day} at {WEEKLY_COHORT_NIGHT.place}
              </strong>
              <small>
                {WEEKLY_COHORT_NIGHT.cost}, {WEEKLY_COHORT_NIGHT.hours}. Bring
                anything.
              </small>
            </span>
            <ArrowRight size={16} aria-hidden />
          </Link>
        </li>
      </ul>
      <p className={styles["muted"]}>
        Meanwhile, every Buffalo opening stays searchable without an account.
      </p>
    </section>
  );
}

function SuggestionCard({
  skill,
  onCommand,
}: {
  skill: SuggestedSkill;
  onCommand: RunSkillCommand;
}) {
  const [pending, setPending] = useState<"confirm" | "dismiss" | null>(null);
  const line = skill.evidence[0];
  if (!line) {
    return null;
  }
  const run = async (kind: "confirm" | "dismiss") => {
    setPending(kind);
    const done =
      kind === "confirm"
        ? await onCommand({ action: "confirm", skill: skill.skill })
        : await onCommand({
            action: "dismiss",
            skill: skill.skill,
            entryId: line.entryId,
          });
    if (!done) {
      setPending(null);
    }
  };
  const more = skill.evidence.length - 1;
  return (
    <article
      className={styles["card"]}
      aria-label={`${skill.label}, found in your work`}
    >
      <div className={styles["cardHead"]}>
        <h4>{skill.label}</h4>
        <span className={styles["found"]}>
          <Sparkle size={12} aria-hidden /> Found in your work
        </span>
      </div>
      <Quote line={line} />
      {more > 0 ? (
        <small className={styles["muted"]}>
          And {more} more {more === 1 ? "line" : "lines"} in your work.
        </small>
      ) : null}
      <div className={styles["decide"]}>
        <Button
          variant="outline"
          status={pending === "dismiss" ? "pending" : "idle"}
          disabled={pending !== null}
          onClick={() => void run("dismiss")}
        >
          Not me
        </Button>
        <Button
          status={pending === "confirm" ? "pending" : "idle"}
          disabled={pending !== null}
          onClick={() => void run("confirm")}
        >
          <Check size={16} aria-hidden /> Yes, I did this
        </Button>
      </div>
    </article>
  );
}

interface AudienceChoice {
  key: string;
  label: string;
  detail: string;
  audience: SettableSkillAudience;
}

const AUDIENCE_CHOICES: readonly AudienceChoice[] = [
  {
    key: "community",
    label: "People in my projects and my room",
    detail: "Project collaborators and members of your cohort",
    audience: { kind: "community" },
  },
  {
    key: "profile",
    label: "My public profile",
    detail:
      "Visible wherever your profile is visible, including a link-only profile",
    audience: { kind: "profile" },
  },
];

function choiceKey(audience: SkillAudience): string {
  return audience.kind;
}

function audienceSummary(audiences: readonly SkillAudience[]): string {
  if (audiences.length === 0) {
    return "Only me";
  }
  return audiences
    .map(
      (audience) =>
        AUDIENCE_CHOICES.find((choice) => choice.key === audience.kind)?.label,
    )
    .join(", ");
}

function ShownCard({
  skill,
  onCommand,
}: {
  skill: ShownSkill;
  onCommand: RunSkillCommand;
}) {
  const [sharing, setSharing] = useState(false);
  const line = skill.evidence[0];
  if (!line) {
    return null;
  }
  const vouch = skill.vouches[0];
  const anyPublic = skill.evidence.some(
    (item) => item.entryVisibility === "public",
  );
  return (
    <article
      className={styles["card"]}
      aria-label={`${skill.label}, shown in your work`}
    >
      <div className={styles["cardHead"]}>
        <h4>{skill.label}</h4>
        {skill.strength === "vouched" ? (
          <span className={styles["vouched"]}>
            <CheckCircle size={12} aria-hidden /> Vouched
          </span>
        ) : (
          <span className={styles["shown"]}>
            <Check size={12} aria-hidden /> Shown
          </span>
        )}
        <Button
          variant="outline"
          size="sm"
          className={styles["shareButton"]}
          aria-expanded={sharing}
          onClick={() => setSharing((open) => !open)}
        >
          {audienceSummary(skill.audiences)}
        </Button>
      </div>
      <Quote line={line} />
      {vouch ? (
        <figure className={styles["vouch"]}>
          <blockquote>“{vouch.quote}”</blockquote>
          <figcaption>
            {vouch.authorName}
            {vouch.authorRole ? `, ${vouch.authorRole}` : ""}
            {vouch.visible ? "" : " · hidden from your profile"}
          </figcaption>
        </figure>
      ) : null}
      {skill.evidence.length > 1 ? (
        <small className={styles["muted"]}>
          Supported by {skill.evidence.length} lines in your work.
        </small>
      ) : null}
      {sharing ? (
        <ShareSheet
          skill={skill}
          anyPublic={anyPublic}
          onCommand={onCommand}
          onClose={() => setSharing(false)}
        />
      ) : null}
    </article>
  );
}

function ShareSheet({
  skill,
  anyPublic,
  onCommand,
  onClose,
}: {
  skill: ShownSkill;
  anyPublic: boolean;
  onCommand: RunSkillCommand;
  onClose: () => void;
}) {
  const id = useId();
  const initial = new Set(
    skill.audiences.flatMap((audience) => {
      const key = choiceKey(audience);
      return key ? [key] : [];
    }),
  );
  const [chosen, setChosen] = useState<ReadonlySet<string>>(initial);
  const [saving, setSaving] = useState(false);
  const toggle = (key: string) => setChosen(new Set([key]));
  const save = async () => {
    setSaving(true);
    const done = await onCommand({
      action: "set-audiences",
      skill: skill.skill,
      audiences: AUDIENCE_CHOICES.filter((choice) =>
        chosen.has(choice.key),
      ).map((choice) => choice.audience),
    });
    setSaving(false);
    if (done) {
      onClose();
    }
  };
  const count = chosen.size;
  return (
    <fieldset className={styles["share"]} aria-describedby={`${id}-note`}>
      <legend id={`${id}-heading`}>Who sees “{skill.label}”</legend>
      <RadioChoiceGroup
        name={id}
        aria-labelledby={`${id}-heading`}
        value={count === 0 ? "only-me" : [...chosen][0]}
        onValueChange={(value) =>
          value === "only-me" ? setChosen(new Set()) : toggle(value)
        }
      >
        <RadioChoiceCard
          value="only-me"
          className={styles["choice"]}
          title="Only me"
          description="The default for everything we find"
        />
        {AUDIENCE_CHOICES.map((choice) => (
          <RadioChoiceCard
            key={choice.key}
            value={choice.key}
            className={styles["choice"]}
            title={choice.label}
            description={choice.detail}
          />
        ))}
      </RadioChoiceGroup>
      <p id={`${id}-note`} className={styles["muted"]}>
        {anyPublic
          ? "Others see only the lines from entries they can already see."
          : "Every line behind this skill is in a private entry, so nobody else sees it until one of those entries is public."}{" "}
        Turning a group off stops it seeing this here; it can’t recall anything
        already sent.
      </p>
      <div className={styles["decide"]}>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            void onCommand({ action: "unconfirm", skill: skill.skill })
          }
          disabled={saving}
        >
          It’s not mine
        </Button>
        <Button
          status={saving ? "pending" : "idle"}
          onClick={() => void save()}
        >
          {count === 0
            ? "Keep it to me"
            : `Share with ${count} ${count === 1 ? "group" : "groups"}`}
        </Button>
      </div>
    </fieldset>
  );
}

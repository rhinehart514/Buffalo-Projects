"use client";

import {
  COMPANY_PLACES,
  COMPANY_SECTORS,
  companyKeyOf,
  parseCompanyLine,
  type CompanyFacts as Facts,
} from "@buffalo/schema";
import { useEffect, useState } from "react";

import { Clash } from "./Clash";
import {
  changeCompanyFact,
  companyFacts,
  type CompanyFactRow,
  type CompanyFactsRead,
} from "./ownerActions";
import { ownerToken } from "./ownerClient";
import styles from "./Record.module.css";

import { say } from "@/components/patterns/Say/say";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { FUNDING_PLACE_LABELS, FUNDING_SECTOR_LABELS } from "@/funding/fit";

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

const CERTIFICATIONS = {
  mwbe: "Minority or women-owned (MWBE)",
  sdvob: "Service-disabled veteran-owned (SDVOB)",
} as const;

/** Years a company could have started, newest first. */
/** How many recent years "Started" lists; funding rules ask about the last few. */
const START_YEARS = 15;

/**
 * The years "Started" offers, newest first: the last fifteen, the oldest
 * reading "or earlier", and a year already kept that is older still.
 */
function startYears(
  kept: number | null,
  now: Date = new Date(),
): { readonly year: number; readonly label: string }[] {
  const last = now.getFullYear();
  const years = Array.from({ length: START_YEARS }, (_, index) => {
    const year = last - index;
    return {
      year,
      label: index === START_YEARS - 1 ? `${year} or earlier` : String(year),
    };
  });
  return kept !== null && kept < last - START_YEARS + 1
    ? [...years, { year: kept, label: String(kept) }]
    : years;
}

/** What the lines say, newest line per key winning. */
function keptFacts(rows: readonly CompanyFactRow[]): Facts {
  let facts: Facts = {};
  for (const row of rows) {
    const parsed = parseCompanyLine(row.text);
    if (parsed.ok) {
      facts = { ...facts, ...parsed.facts };
    }
  }
  return facts;
}

/** One answer the way the form says it: "founded: 2024" is "2024". */
function sayAnswer(line: string): string {
  const parsed = parseCompanyLine(line);
  if (!parsed.ok) {
    return line;
  }
  const { place, founded, sector, teamSize, raised, certifications } =
    parsed.facts;
  if (place) {
    return FUNDING_PLACE_LABELS[place];
  }
  if (founded) {
    return founded === "not-started"
      ? "Not operating yet"
      : String(founded.year);
  }
  if (sector) {
    return FUNDING_SECTOR_LABELS[sector];
  }
  if (certifications) {
    return (
      certifications
        .flatMap((each) => (each === "none" ? [] : [CERTIFICATIONS[each]]))
        .join(" and ") || "No certifications"
    );
  }
  return String(teamSize ?? raised ?? line);
}

/** The line that answers what this one does, as last read. */
function answerLike(rows: readonly CompanyFactRow[], line: string): string {
  const key = companyKeyOf(line);
  return (
    rows.filter((row) => companyKeyOf(row.text) === key).at(-1)?.text ?? ""
  );
}

/**
 * Save one answer over the ones this page showed. A change to another answer
 * meanwhile doesn't matter to this one; a change to this one comes back as
 * what stands now, with theirs still to use.
 */
async function keepAnswer(
  projectId: string,
  line: string,
  seen: CompanyFactsRead,
) {
  const token = await ownerToken();
  const first = await changeCompanyFact(token, projectId, line, seen.version);
  if (first.ok || !first.conflict) {
    return first;
  }
  const fresh = await companyFacts(token, projectId);
  if (!fresh.ok) {
    return fresh;
  }
  const now = answerLike(fresh.value.rows, line);
  if (now !== answerLike(seen.rows, line) && now !== line) {
    return { ok: false as const, error: first.error, fresh: fresh.value, now };
  }
  return changeCompanyFact(token, projectId, line, fresh.value.version);
}

const NONE_READ: CompanyFactsRead = { rows: [], version: 1 };

/**
 * What programs ask about the company, said once for every teammate's agent.
 * Each answer saves as it changes.
 */
export function CompanyFacts({
  projectId,
  onSaved,
}: {
  projectId: string;
  /** After a fact is kept: what depends on the facts reads them again. */
  onSaved?: () => void;
}) {
  const [read, setRead] = useState(NONE_READ);
  // Their answer, and the one someone else gave since, until they pick.
  const [clash, setClash] = useState<{
    readonly line: string;
    readonly now: string;
  } | null>(null);
  const [working, setWorking] = useState(false);
  const [team, setTeam] = useState("");
  const [raised, setRaised] = useState("");

  useEffect(() => {
    let live = true;
    void ownerToken()
      .then((token) => companyFacts(token, projectId))
      .then((result) => {
        if (live && result.ok) {
          setRead(result.value);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [projectId]);

  const facts = keptFacts(read.rows);
  useEffect(() => {
    setTeam(facts.teamSize === undefined ? "" : String(facts.teamSize));
    setRaised(facts.raised === undefined ? "" : String(facts.raised));
  }, [facts.teamSize, facts.raised]);

  async function change(text: string) {
    setWorking(true);
    const result = await keepAnswer(projectId, text, read).catch(() => ({
      ok: false as const,
      error: "Couldn’t save that.",
    }));
    setWorking(false);
    if (!result.ok) {
      if ("fresh" in result) {
        setRead(result.fresh);
        setClash({ line: text, now: result.now });
        return;
      }
      failed(result.error);
      return;
    }
    setClash(null);
    setRead(result.value);
    onSaved?.();
  }

  const write = (key: string, value: string) => {
    if (value) {
      void change(`${key}: ${value}`);
    }
  };

  const founded =
    facts.founded === "not-started"
      ? "not-started"
      : facts.founded
        ? String(facts.founded.year)
        : "";
  const held = new Set(facts.certifications ?? []);
  const certify = (which: keyof typeof CERTIFICATIONS, on: boolean) => {
    const next = new Set([...held].filter((each) => each !== "none"));
    if (on) {
      next.add(which);
    } else {
      next.delete(which);
    }
    write("certifications", next.size ? [...next].join(",") : "none");
  };

  return (
    <div className={styles["badge"]}>
      <div className={styles["facts"]}>
        <label>
          <span aria-hidden="true">Based in</span>
          <NativeSelect
            aria-label="Based in"
            value={facts.place ?? ""}
            disabled={working}
            onChange={(event) => write("place", event.target.value)}
          >
            <option value="" disabled>
              Choose
            </option>
            {COMPANY_PLACES.map((place) => (
              <option key={place} value={place}>
                {FUNDING_PLACE_LABELS[place]}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          <span aria-hidden="true">Started</span>
          <NativeSelect
            aria-label="Started"
            value={founded}
            disabled={working}
            onChange={(event) => write("founded", event.target.value)}
          >
            <option value="" disabled>
              Choose
            </option>
            <option value="not-started">Not operating yet</option>
            {startYears(
              facts.founded && facts.founded !== "not-started"
                ? facts.founded.year
                : null,
            ).map(({ year, label }) => (
              <option key={year} value={String(year)}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          <span aria-hidden="true">Sector</span>
          <NativeSelect
            aria-label="Sector"
            value={facts.sector ?? ""}
            disabled={working}
            onChange={(event) => write("sector", event.target.value)}
          >
            <option value="" disabled>
              Choose
            </option>
            {COMPANY_SECTORS.map((sector) => (
              <option key={sector} value={sector}>
                {FUNDING_SECTOR_LABELS[sector]}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          <span aria-hidden="true">People on it</span>
          <Input
            aria-label="People on it"
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="How many"
            value={team}
            disabled={working}
            onChange={(event) => setTeam(event.target.value)}
            onBlur={() => {
              if (team && team !== String(facts.teamSize ?? "")) {
                write("team_size", team);
              }
            }}
          />
        </label>
        <label>
          <span aria-hidden="true">Raised ($)</span>
          <Input
            aria-label="Raised in dollars"
            inputMode="numeric"
            placeholder="0 if nothing"
            value={raised}
            disabled={working}
            onChange={(event) => setRaised(event.target.value)}
            onBlur={() => {
              if (raised && raised !== String(facts.raised ?? "")) {
                write("raised", raised);
              }
            }}
          />
        </label>
      </div>
      {(Object.keys(CERTIFICATIONS) as (keyof typeof CERTIFICATIONS)[]).map(
        (which) => (
          <Checkbox
            key={which}
            label={CERTIFICATIONS[which]}
            checked={held.has(which)}
            disabled={working}
            onCheckedChange={(on) => certify(which, on)}
          />
        ),
      )}
      {clash ? (
        <Clash
          now={clash.now ? sayAnswer(clash.now) : ""}
          yours={sayAnswer(clash.line)}
          busy={working}
          onYours={() => void change(clash.line)}
          onTheirs={() => setClash(null)}
        />
      ) : null}
      <p className={styles["quiet"]}>
        Programs ask these. Say them once and every agent on this project reuses
        your answer.
      </p>
    </div>
  );
}

"use client";

import {
  COMPANY_PLACES,
  COMPANY_SECTORS,
  parseCompanyLine,
  type CompanyFacts as Facts,
} from "@buffalo/schema";
import { useEffect, useState } from "react";

import {
  changeCompanyFact,
  companyFacts,
  type CompanyFactRow,
} from "./ownerActions";
import { ownerToken } from "./ownerClient";
import styles from "./Record.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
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
function startYears(now: Date = new Date()): number[] {
  const last = now.getFullYear();
  return Array.from({ length: last - 1949 }, (_, index) => last - index);
}

/** What the kept lines say, newest line per key winning. */
function keptFacts(rows: readonly CompanyFactRow[]): Facts {
  let facts: Facts = {};
  for (const row of rows) {
    if (row.state !== "kept") {
      continue;
    }
    const parsed = parseCompanyLine(row.text);
    if (parsed.ok) {
      facts = { ...facts, ...parsed.facts };
    }
  }
  return facts;
}

/** A company line in plain words: "City of Buffalo", "Team of 4". */
export function plainFact(text: string): string {
  const parsed = parseCompanyLine(text);
  if (!parsed.ok) {
    return text;
  }
  const { facts } = parsed;
  switch (parsed.key) {
    case "place":
      return facts.place
        ? `Based in: ${FUNDING_PLACE_LABELS[facts.place]}`
        : text;
    case "founded":
      return facts.founded === "not-started"
        ? "Not operating yet"
        : facts.founded
          ? `Started ${facts.founded.month ? `${facts.founded.month}/` : ""}${facts.founded.year}`
          : text;
    case "team_size":
      return `Team of ${facts.teamSize}`;
    case "raised":
      return facts.raised
        ? `Raised $${facts.raised.toLocaleString("en-US")}`
        : "Raised nothing from investors";
    case "sector":
      return facts.sector
        ? `Sector: ${FUNDING_SECTOR_LABELS[facts.sector]}`
        : text;
    case "certifications": {
      const held = (facts.certifications ?? []).filter(
        (each) => each !== "none",
      );
      return held.length === 0
        ? "No certifications"
        : `Certified ${held.map((each) => each.toUpperCase()).join(" and ")}`;
    }
  }
}

/**
 * What programs ask about the company, said once for every teammate's agent.
 * Each answer saves as it changes. An agent's proposal waits here, in plain
 * words, until an owner confirms it.
 */
export function CompanyFacts({ projectId }: { projectId: string }) {
  const [rows, setRows] = useState<readonly CompanyFactRow[]>([]);
  const [working, setWorking] = useState(false);
  const [team, setTeam] = useState("");
  const [raised, setRaised] = useState("");

  useEffect(() => {
    let live = true;
    void ownerToken()
      .then((token) => companyFacts(token, projectId))
      .then((result) => {
        if (live && result.ok) {
          setRows(result.value);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [projectId]);

  const facts = keptFacts(rows);
  useEffect(() => {
    setTeam(facts.teamSize === undefined ? "" : String(facts.teamSize));
    setRaised(facts.raised === undefined ? "" : String(facts.raised));
  }, [facts.teamSize, facts.raised]);

  async function change(
    next: Parameters<typeof changeCompanyFact>[2],
  ): Promise<boolean> {
    setWorking(true);
    const result = await changeCompanyFact(
      await ownerToken(),
      projectId,
      next,
    ).catch(() => ({ ok: false as const, error: "Couldn’t save that." }));
    setWorking(false);
    if (!result.ok) {
      failed(result.error);
      return false;
    }
    setRows(result.value);
    return true;
  }

  const write = (key: string, value: string) => {
    if (value) {
      void change({ op: "write", text: `${key}: ${value}` });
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

  const proposed = rows.filter((row) => row.state === "proposed");
  return (
    <div className={styles["badge"]}>
      {proposed.map((row) => (
        <span key={row.lineId} className={styles["ownerCell"]}>
          <span>{plainFact(row.text)}?</span>
          <Button
            size="sm"
            disabled={working}
            onClick={() => void change({ op: "accept", lineId: row.lineId })}
          >
            Confirm
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={working}
            onClick={() => void change({ op: "dismiss", lineId: row.lineId })}
          >
            Not right
          </Button>
        </span>
      ))}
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
            {startYears().map((year) => (
              <option key={year} value={String(year)}>
                {year}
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
      <p className={styles["quiet"]}>
        Programs ask these. Say them once and every agent on this project reuses
        your answer.
      </p>
    </div>
  );
}

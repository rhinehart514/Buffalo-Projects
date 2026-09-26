"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

import { OrganizationContent } from "./OrganizationContent";
import { OwnerStudy } from "./OwnerStudy";
import { directions, hypotheses, type Direction, type View } from "./study";
import styles from "./Study.module.css";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { ArrowRight, ArrowUpRight, Buildings } from "@/icons";
import type { PublicMapFieldItem, PublicMapItem } from "@/map/types";

const PublicMapCanvas = dynamic(
  () =>
    import("@/map/PublicMapCanvas").then((module) => module.PublicMapCanvas),
  { ssr: false },
);
const ignoreMapEvent = () => {
  /* This study keeps all examples visible when the camera moves. */
};

function OrganizationResults({
  organizations,
  direction,
  onSelect,
}: {
  readonly organizations: readonly PublicMapItem[];
  readonly direction: Direction;
  readonly onSelect: (id: string) => void;
}) {
  return (
    <ul className={styles["results"]}>
      {organizations.map((organization) => (
        <li key={organization.id}>
          <Button
            variant="ghost"
            size="content"
            className={styles["result"]}
            onClick={() => onSelect(organization.id)}
          >
            <span className={styles["initial"]} aria-hidden>
              {organization.title.slice(0, 1)}
            </span>
            <span className={styles["resultCopy"]}>
              <strong>{organization.title}</strong>
              <span>
                {direction === "directory"
                  ? organization.locationLabel
                  : `${organization.openings?.length ?? 0} openings in this snapshot`}
              </span>
            </span>
            <ArrowRight size={20} aria-hidden />
          </Button>
        </li>
      ))}
    </ul>
  );
}

function ActivityResults({
  organizations,
  onSelect,
}: {
  readonly organizations: readonly PublicMapItem[];
  readonly onSelect: (id: string) => void;
}) {
  return (
    <div className={styles["activityResults"]}>
      {organizations.map((organization) => (
        <section key={organization.id}>
          <p className={styles["kicker"]}>From {organization.title}</p>
          <h2>{organization.openings?.[0]?.title}</h2>
          <p>{organization.openings?.[0]?.locationLabel}</p>
          <div className={styles["activityActions"]}>
            <Button variant="outline" onClick={() => onSelect(organization.id)}>
              Explore {organization.title} <ArrowRight size={16} aria-hidden />
            </Button>
            {organization.openings?.[0]?.sourceUrl ? (
              <a
                href={organization.openings[0].sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                View opening <ArrowUpRight size={16} aria-hidden />
              </a>
            ) : null}
          </div>
        </section>
      ))}
    </div>
  );
}

function Discovery({
  organizations,
  direction,
  onSelect,
}: {
  readonly organizations: readonly PublicMapItem[];
  readonly direction: Direction;
  readonly onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const filtered = organizations.filter((item) =>
    `${item.title} ${item.locationLabel}`
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  );
  return (
    <div className={styles["discovery"]}>
      <header className={styles["discoveryHeader"]}>
        <p className={styles["kicker"]}>The Map is growing</p>
        <h1>
          {direction === "activity"
            ? "Find a reason to connect."
            : "Meet more of Buffalo."}
        </h1>
        <p>
          Go beyond the pin. Discover the organizations behind the work, and
          what you can do with them.
        </p>
      </header>
      <div className={styles["search"]}>
        <Field.Root>
          <Field.Label>Find an organization</Field.Label>
          <Input
            type="search"
            placeholder="Name or location"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field.Root>
        <p role="status">{filtered.length} organizations · Source snapshot</p>
      </div>
      {filtered.length ? (
        direction === "activity" ? (
          <ActivityResults organizations={filtered} onSelect={onSelect} />
        ) : (
          <OrganizationResults
            organizations={filtered}
            direction={direction}
            onSelect={onSelect}
          />
        )
      ) : (
        <div className={styles["empty"]}>
          <h2>No organizations found</h2>
          <p>Try a different name or location.</p>
          <Button variant="outline" onClick={() => setQuery("")}>
            Clear search
          </Button>
        </div>
      )}
      <aside className={styles["startInvitation"]}>
        <Buildings size={24} aria-hidden />
        <div>
          <h2>Your organization belongs here, too.</h2>
          <p>
            Introduce your work. Connect your public information. Help people
            find their next step with you.
          </p>
          <Button
            variant="outline"
            onClick={() => {
              const first = organizations[0];
              if (first) {
                onSelect(first.id);
              }
            }}
            disabled={!organizations.length}
          >
            See how an organization takes shape{" "}
            <ArrowRight size={16} aria-hidden />
          </Button>
          <small>Explore an example, then try its owner preview.</small>
        </div>
      </aside>
    </div>
  );
}

export function OrganizationStudy({
  organizations,
  mapItems,
}: {
  readonly organizations: readonly PublicMapItem[];
  readonly mapItems: readonly PublicMapFieldItem[];
}) {
  const [direction, setDirection] = useState<Direction>("map");
  const [view, setView] = useState<View>("discover");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapStatus, setMapStatus] = useState<
    "loading" | "ready" | "unavailable"
  >("loading");
  const onMapReady = useCallback(() => setMapStatus("ready"), []);
  const onMapUnavailable = useCallback(() => setMapStatus("unavailable"), []);
  const panelRef = useRef<HTMLDivElement>(null);
  const previousView = useRef(view);
  const selected = organizations.find((item) => item.id === selectedId);
  const showMap = direction === "map" && view !== "manage";
  useEffect(() => {
    if (previousView.current !== view) {
      panelRef.current?.focus();
      panelRef.current?.scrollTo({ top: 0 });
      previousView.current = view;
    }
  }, [view]);
  function selectOrganization(id: string) {
    setSelectedId(id);
    setView("profile");
  }
  return (
    <article
      className={styles["study"]}
      data-direction={direction}
      data-view={view}
    >
      <div className={styles["studyBar"]}>
        <div>
          <strong>Organizations / The start</strong>
          <span>
            Layout study · Aug 26 source snapshot · No live publishing
          </span>
        </div>
        <div
          className={styles["directionPicker"]}
          role="group"
          aria-label="Layout direction"
        >
          {directions.map((item) => (
            <Button
              key={item.value}
              variant="ghost"
              size="sm"
              aria-pressed={direction === item.value}
              onClick={() => setDirection(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <details className={styles["comparison"]}>
          <summary>Compare</summary>
          <div>
            {directions.map((item) => (
              <p key={item.value}>
                <strong>{item.label}</strong>
                {hypotheses[item.value]}
              </p>
            ))}
          </div>
        </details>
      </div>
      <div className={styles["experience"]}>
        <div
          ref={panelRef}
          tabIndex={-1}
          className={styles["contentPanel"]}
          aria-label={
            view === "discover"
              ? "Discover organizations"
              : `${selected?.title ?? "Organization"} ${view}`
          }
        >
          {view === "discover" ? (
            <Discovery
              organizations={organizations}
              direction={direction}
              onSelect={selectOrganization}
            />
          ) : null}
          {view === "profile" && selected ? (
            <>
              <div className={styles["profileNav"]}>
                <Button variant="ghost" onClick={() => setView("discover")}>
                  ← Organizations
                </Button>
                <Button variant="outline" onClick={() => setView("manage")}>
                  Owner preview
                </Button>
              </div>
              <OrganizationContent
                organization={selected}
                onManage={() => setView("manage")}
              />
            </>
          ) : null}
          {view === "manage" && selected ? (
            <OwnerStudy
              key={selected.id}
              organization={selected}
              direction={direction}
              onBack={() => setView("profile")}
            />
          ) : null}
        </div>
        {showMap ? (
          <div className={styles["map"]} aria-label="Organization locations">
            <PublicMapCanvas
              items={mapItems}
              temporalFocus={null}
              selectedId={selectedId}
              detailsOpen={false}
              hoveredId={null}
              onSelect={selectOrganization}
              onOpenDetails={() => {
                if (selected) {
                  setView("profile");
                  panelRef.current
                    ?.querySelector("section[aria-label^='Openings']")
                    ?.scrollIntoView({ block: "start" });
                }
              }}
              onClearSelection={() => {
                setSelectedId(null);
                setView("discover");
              }}
              onHover={ignoreMapEvent}
              onReady={onMapReady}
              onUnavailable={onMapUnavailable}
              onViewportChange={ignoreMapEvent}
              occludedLeft={0}
            />
            <div className={styles["mapCaption"]}>
              <span className={styles["mapDot"]} />
              <div>
                <strong>Organizations, on the Map.</strong>
                <p>Start with a name. See what it connects to.</p>
              </div>
            </div>
            {mapStatus !== "ready" ? (
              <p className={styles["mapStatus"]} role="status">
                {mapStatus === "loading"
                  ? "Loading the Map…"
                  : "Map unavailable. Every organization is still available in the list."}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

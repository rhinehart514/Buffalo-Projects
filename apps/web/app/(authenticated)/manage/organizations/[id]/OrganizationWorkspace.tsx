"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { OrganizationOfferings } from "./OrganizationOfferings";
import { OrganizationProjects } from "./OrganizationProjects";
import { organizationRequest } from "./organizationRequest";
import {
  OrganizationTeam,
  roleName,
  type TeamMember,
} from "./OrganizationTeam";
import styles from "./OrganizationWorkspace.module.css";

import { Button } from "@/components/ui/Button";
import { useManagedResources } from "@/components/workspace/ManagedResources";
import {
  ORGANIZATION_SECTIONS as sections,
  useOrganizationNavigation,
} from "@/components/workspace/OrganizationNavigation";
import { ClientRequestError } from "@/lib/http/clientRequest";
import type {
  OrganizationRecordV1,
  OrganizationPublicProjectionV1,
  OrganizationSourceConnectionV1,
} from "@/organizations/contracts";
import type { OrganizationOffering } from "@/organizations/offeringContracts";
export function OrganizationWorkspace({
  organization,
  role,
  permissions,
  projection,
  sources,
  onChanged,
  children,
}: {
  organization: OrganizationRecordV1;
  role: string;
  permissions: readonly string[];
  projection: OrganizationPublicProjectionV1 | null;
  sources: readonly OrganizationSourceConnectionV1[];
  onChanged: (record: OrganizationRecordV1) => void;
  children: ReactNode;
}) {
  const router = useRouter();
  const requestedSection = useSearchParams().get("section");
  const linkedSection = sections.find(
    (candidate) => candidate.toLowerCase() === requestedSection?.toLowerCase(),
  );
  const { resources } = useManagedResources();
  const [section, setSection] = useState<(typeof sections)[number]>(
    linkedSection ?? "Overview",
  );
  useEffect(() => {
    if (linkedSection) {
      setSection(linkedSection);
    }
  }, [linkedSection]);
  const navigationContext = useOrganizationNavigation();
  const setNavigation = navigationContext?.setNavigation;
  useEffect(() => {
    setNavigation?.({
      id: organization.id,
      name: organization.displayName,
      section,
      onSelect: setSection,
    });
    return () => setNavigation?.(null);
  }, [setNavigation, organization.id, organization.displayName, section]);
  const [offerings, setOfferings] = useState<OrganizationOffering[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [teamStatus, setTeamStatus] = useState("loading");
  const [teamError, setTeamError] = useState("");
  const loadTeam = useCallback(async () => {
    setTeamError("");
    setTeamStatus("loading");
    try {
      const team = await organizationRequest<{ members: TeamMember[] }>(
        organization.id,
        "team",
      );
      setMembers(team.members);
      setTeamStatus("ready");
    } catch (e) {
      setMembers([]);
      setTeamError(e instanceof Error ? e.message : "Couldn’t load your team.");
      setTeamStatus(
        e instanceof ClientRequestError && e.status === 403
          ? "verification"
          : "error",
      );
    }
  }, [organization.id]);
  const loadOfferings = useCallback(async () => {
    setError("");
    setStatus((current) => (current === "ready" ? current : "loading"));
    try {
      const offers = await organizationRequest<{
        offerings: OrganizationOffering[];
      }>(organization.id, "offerings");
      setOfferings(offers.offerings);
      setStatus("ready");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Couldn’t load this workspace.",
      );
      setStatus("error");
    }
  }, [organization.id]);
  const load = useCallback(async () => {
    await Promise.all([loadOfferings(), loadTeam()]);
  }, [loadOfferings, loadTeam]);
  useEffect(() => {
    void load();
  }, [load]);
  const canEdit = permissions.includes("edit-authored-fields");
  const published = offerings.filter(
    (o) =>
      o.state !== "closed" &&
      (o.state === "published" || o.publishedFields) &&
      (!(o.publishedFields?.deadline ?? o.deadline) ||
        Date.parse((o.publishedFields?.deadline ?? o.deadline)!) > Date.now()),
  );
  const needsAttention = offerings.filter(
    (o) =>
      o.state === "draft" ||
      (o.state !== "closed" &&
        o.deadline &&
        Date.parse(o.deadline) <= Date.now()),
  );
  const organizations = resources.filter((r) => r.type === "organization");
  return (
    <div className={styles["workspace"]}>
      <div className={styles["context"]}>
        <label>
          Working with
          <select
            aria-label="Switch organization"
            className={styles["select"]}
            value={organization.id}
            onChange={(e) => {
              const resource = organizations.find(
                (r) => r.id === e.target.value,
              );
              if (resource) {
                router.push(resource.href);
              }
            }}
          >
            <option value={organization.id}>{organization.displayName}</option>
            {organizations
              .filter((r) => r.id !== organization.id)
              .map((r) => (
                <option value={r.id} key={r.id}>
                  {r.name}
                </option>
              ))}
          </select>
        </label>
        <p className={styles["muted"]}>
          {roleName(role)} access ·{" "}
          {projection ? (
            <Link
              className={styles["link"]}
              href={`/organizations/${organization.slug}`}
            >
              View public page
            </Link>
          ) : (
            "Organization page is not public"
          )}
        </p>
      </div>
      {!navigationContext && (
        <nav className={styles["nav"]} aria-label="Organization workspace">
          {sections.map((name) => (
            <button
              key={name}
              type="button"
              aria-current={section === name ? "page" : undefined}
              onClick={() => setSection(name)}
            >
              {name}
            </button>
          ))}
        </nav>
      )}
      {section !== "Information" && section !== "Team" && error && (
        <div role="alert" className={styles["notice"]}>
          <p>{error}</p>
          <Button variant="secondary" onClick={() => void load()}>
            Retry workspace
          </Button>
        </div>
      )}
      {section === "Overview" && (
        <>
          <section className={styles["section"]}>
            <div className={styles["heading"]}>
              <div>
                <h2>Your offerings</h2>
                <p className={styles["muted"]}>
                  Keep your opportunities current with your team, and give
                  people a clear next step.
                </p>
              </div>
              {canEdit && (
                <Button onClick={() => setSection("Briefs & offerings")}>
                  Manage offerings
                </Button>
              )}
            </div>
            {status === "loading" && (
              <p role="status">Loading offerings and activity…</p>
            )}
            {status === "ready" && (
              <>
                <dl className={styles["metrics"]}>
                  <div>
                    <dt>Published offerings</dt>
                    <dd>{published.length}</dd>
                  </div>
                  <div>
                    <dt>Need attention</dt>
                    <dd>{needsAttention.length}</dd>
                  </div>
                  <div>
                    <dt>Link clicks</dt>
                    <dd>{offerings.reduce((n, o) => n + o.clicks, 0)}</dd>
                  </div>
                </dl>
                <p className={styles["muted"]}>
                  Link clicks count visits through your published offering links
                  since they were added. They include repeat visits and may
                  include automated traffic. They do not measure completed
                  applications or registrations.
                </p>
              </>
            )}
          </section>
          <section className={styles["section"]}>
            <h2>Needs attention</h2>
            <ul className={styles["list"]}>
              {!organization.authoredDescription && (
                <li className={styles["row"]}>
                  <div>
                    <h3>Explain what your organization does</h3>
                    <p className={styles["muted"]}>
                      Help people understand who you serve and how you can help.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => setSection("Information")}
                  >
                    Review information
                  </Button>
                </li>
              )}
              {!organization.canonicalWebsite && (
                <li className={styles["row"]}>
                  <div>
                    <h3>Add your website</h3>
                    <p className={styles["muted"]}>
                      Give people a way to learn more and contact you.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => setSection("Information")}
                  >
                    Review information
                  </Button>
                </li>
              )}
              {sources
                .filter((s) => s.status === "failed")
                .map((s) => (
                  <li className={styles["row"]} key={s.id}>
                    <div>
                      <h3>Check {s.sourceOwnerName}</h3>
                      <p className={styles["muted"]}>
                        {s.failureReason ?? "This source needs an update."}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      onClick={() => setSection("Information")}
                    >
                      Review source
                    </Button>
                  </li>
                ))}
              {needsAttention.map((o) => (
                <li className={styles["row"]} key={o.id}>
                  <div>
                    <h3>{o.title}</h3>
                    <p className={styles["muted"]}>
                      {o.state === "draft"
                        ? "Draft ready for your review."
                        : "The deadline has passed. Update or close this offering."}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => setSection("Briefs & offerings")}
                  >
                    Review offering
                  </Button>
                </li>
              ))}
            </ul>
            {status === "ready" && !offerings.length && (
              <div className={styles["empty"]}>
                <h3>What can someone do with your organization?</h3>
                <p className={styles["muted"]}>
                  Start with one opening, event, program, or resource. Explain
                  who it’s for and where to take the next step.
                </p>
                <Button
                  variant="secondary"
                  onClick={() => setSection("Briefs & offerings")}
                >
                  {canEdit ? "Add your first offering" : "View offerings"}
                </Button>
              </div>
            )}
            {status === "ready" &&
              offerings.length > 0 &&
              !needsAttention.length &&
              organization.authoredDescription &&
              organization.canonicalWebsite &&
              !sources.some((s) => s.status === "failed") && (
                <p className={`${styles["muted"]} mt-4`}>
                  No updates flagged. Check your offerings when availability
                  changes.
                </p>
              )}
          </section>
          {projection?.jobs.length || projection?.events.length ? (
            <section className={styles["section"]}>
              <h2>Also found on your website</h2>
              <p className={styles["muted"]}>
                These jobs and events come from credited sources. Update their
                original pages when details change.
              </p>
              <ul className={styles["list"]}>
                {projection.jobs.map((j) => (
                  <li className={styles["row"]} key={j.recordId}>
                    <div>
                      <p className={styles["meta"]}>
                        Job · Source checked{" "}
                        {new Date(j.observedAt).toLocaleDateString()}
                      </p>
                      <h3>
                        <Link className={styles["link"]} href={j.href}>
                          {j.title}
                        </Link>
                      </h3>
                    </div>
                  </li>
                ))}
                {projection.events.map((e) => (
                  <li className={styles["row"]} key={e.recordId}>
                    <div>
                      <p className={styles["meta"]}>
                        Event · Source checked{" "}
                        {new Date(e.observedAt).toLocaleDateString()}
                      </p>
                      <h3>
                        <Link className={styles["link"]} href={e.href}>
                          {e.name}
                        </Link>
                      </h3>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
      {status === "ready" && (
        <div hidden={section !== "Briefs & offerings"}>
          <OrganizationOfferings
            id={organization.id}
            offerings={offerings}
            canEdit={canEdit}
            members={members}
            onChanged={load}
          />
        </div>
      )}
      {section === "Projects" && (
        <OrganizationProjects
          id={organization.id}
          canAct={permissions.includes("publish")}
        />
      )}
      <div hidden={section !== "Information"}>{children}</div>
      {section === "Team" && teamStatus === "loading" && (
        <p role="status">Loading team…</p>
      )}
      {section === "Team" && teamStatus === "verification" && (
        <section className={styles["section"]}>
          <h2>Your team</h2>
          <p>Verify your email to see the team.</p>
          <Button variant="secondary" onClick={() => void loadTeam()}>
            Retry team
          </Button>
        </section>
      )}
      {section === "Team" && teamStatus === "error" && (
        <div role="alert" className={styles["notice"]}>
          <p>{teamError}</p>
          <Button variant="secondary" onClick={() => void loadTeam()}>
            Retry team
          </Button>
        </div>
      )}
      {section === "Team" && teamStatus === "ready" && (
        <OrganizationTeam
          id={organization.id}
          onChanged={(record) => {
            onChanged(record);
            void load();
          }}
        />
      )}
    </div>
  );
}

"use client";

import type { SwitchboardChange } from "@buffalo/schema";
import { useCallback, useEffect, useState } from "react";

import {
  SectionCard,
  SettingsLine,
  SettingsRow,
} from "../components/SettingsAtoms";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Switch } from "@/components/ui/Switch";
import type { RulesPlace } from "@/projectRecord/handoffRulesAsks";
import { clientRequest } from "@/services/http/clientRequest";

/**
 * Handoff rules and standing routes (12/17), where a person turns each rule
 * on or off and confirms or removes a route: one block per team they own
 * and per project they own in no team. Every rule starts off. Nothing here
 * sends anything; an ask a rule opens lands in Needs you.
 */
export function HandoffRulesSection() {
  const [places, setPlaces] = useState<RulesPlace[] | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const read = await clientRequest<{ places: RulesPlace[] }>(
      "/api/handoff-rules",
      {},
      "Handoff rules couldn’t load.",
    ).catch(() => null);
    setPlaces(read?.places ?? []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const change = async (projectId: string, body: SwitchboardChange) => {
    setBusy(true);
    try {
      const done = await clientRequest<{ note: string }>(
        `/api/projects/${encodeURIComponent(projectId)}/handoff-rules`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
        "That didn’t save. Try again.",
      );
      say({ look: "toast", tone: "done", text: done.note, irreversible: true });
      await load();
    } catch (error) {
      say({
        look: "toast",
        tone: "failed",
        text: error instanceof Error ? error.message : "That didn’t save.",
        irreversible: true,
      });
    } finally {
      setBusy(false);
    }
  };
  if (!places?.length) {
    return null;
  }
  return (
    <SectionCard id="handoff-rules" title="Handoff rules">
      {places.map((place) => {
        const first = place.projects[0]!;
        const routes = place.projects.flatMap((project) =>
          project.routes
            .filter(
              (route) =>
                route.inEffect &&
                (route.scope === "project" || project === first),
            )
            .map((route) => ({ project, route })),
        );
        const suggested = place.projects.flatMap((project) =>
          project.suggestedRoutes.map((suggestion) => ({
            project,
            suggestion,
          })),
        );
        return (
          <div key={`${place.scope.kind}:${place.scope.id}`}>
            <SettingsRow>
              <p className="text-body text-ink">
                {place.name}
                <span className="text-ink-3">
                  {place.scope.kind === "team"
                    ? " · every project in the team"
                    : " · this project"}
                </span>
              </p>
            </SettingsRow>
            {place.rules.map((rule) => (
              <SettingsLine key={rule.id} name={rule.name} says={rule.says}>
                <Switch
                  label={rule.name}
                  checked={rule.on}
                  disabled={busy || !place.canChange}
                  onChange={(on) =>
                    void change(first.projectId, { rule: rule.id, on })
                  }
                />
              </SettingsLine>
            ))}
            {routes.map(({ project, route }) => (
              <SettingsLine
                key={route.id}
                name={`Route: ${route.words}`}
                says={`${route.scope === "team" ? "Every project in the team" : project.projectName}: asks go to ${route.name} unless someone names who. Steps that publish, send or apply still need a person’s yes.`}
              >
                <ConfirmButton
                  label="Remove"
                  confirm="Remove route"
                  keep="Keep it"
                  onConfirm={() =>
                    void change(project.projectId, { removeRoute: route.id })
                  }
                />
              </SettingsLine>
            ))}
            {suggested.map(({ project, suggestion }) => (
              <SettingsLine
                key={`${project.projectId}:${suggestion.kind}:${suggestion.name}`}
                name={`Suggested: ${suggestion.words}`}
                says={`${suggestion.name} closed ${suggestion.closed} asks of this kind on ${project.projectName}. Send the next ones there?`}
              >
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy || !place.canChange}
                  onClick={() =>
                    void change(project.projectId, suggestion.confirm)
                  }
                >
                  Confirm route
                </Button>
              </SettingsLine>
            ))}
          </div>
        );
      })}
    </SectionCard>
  );
}

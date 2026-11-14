"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  SectionCard,
  SettingsInlineAction,
  SettingsRow,
} from "../components/SettingsAtoms";

import { AlertEmailVerification } from "@/alerts/AlertEmailVerification";
import { alertsRequest } from "@/alerts/client";
import type { AlertsView, DigestFrequency } from "@/alerts/contracts";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Switch } from "@/components/ui/Switch";
import { clientRequest } from "@/lib/http/clientRequest";
import fi from "@/profile/Instrument.module.css";
import { useAuthStore } from "@/stores/authStore";

const FREQUENCIES: ReadonlyArray<{ value: DigestFrequency; label: string }> = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "off", label: "Off" },
];

const LAYER_LABELS = { job: "Jobs", event: "Events" } as const;

export function AlertsSection({
  request = alertsRequest,
  sendVerification,
}: {
  request?: typeof alertsRequest;
  sendVerification?: () => Promise<void>;
} = {}) {
  const user = useAuthStore((state) => state.user);
  const [view, setView] = useState<AlertsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Emails about your own projects: a separate setting from saved searches.
  const [projectEmails, setProjectEmails] = useState<boolean | null>(null);

  useEffect(() => {
    clientRequest<{ muted: boolean }>("/api/builder/notices")
      .then((setting) => setProjectEmails(!setting.muted))
      .catch(() => setProjectEmails(null));
  }, []);

  async function changeProjectEmails(on: boolean) {
    const before = projectEmails;
    setProjectEmails(on);
    try {
      await clientRequest("/api/builder/notices", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ muted: !on }),
      });
    } catch {
      setProjectEmails(before);
      toast.error("Couldn’t change that. Try again.");
    }
  }

  useEffect(() => {
    request()
      .then(setView)
      .catch((error) => {
        setError(
          error instanceof Error ? error.message : "Alerts couldn’t load.",
        );
      });
  }, [request]);

  const change = useCallback(
    async (mutation: Parameters<typeof request>[0]) => {
      setSaving(true);
      try {
        setView(await request(mutation));
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Could not save your alerts.",
        );
      } finally {
        setSaving(false);
      }
    },
    [request],
  );

  return (
    <SectionCard id="alerts" title="Alerts">
      {error ? (
        <p role="alert" className={`text-destructive ${fi["setBody"]}`}>
          {error}
        </p>
      ) : !view ? (
        <p
          role="status"
          className={`text-foreground-secondary ${fi["setBody"]}`}
        >
          Loading alerts…
        </p>
      ) : (
        <>
          {user && !user.emailVerified ? (
            <SettingsRow>
              <AlertEmailVerification
                email={user.email}
                send={sendVerification}
              />
            </SettingsRow>
          ) : null}
          <SettingsRow>
            <p className={`text-foreground ${fi["setName"]}`}>
              New matches for saved searches
            </p>
            <p className={`mb-3 text-foreground-secondary ${fi["setBody"]}`}>
              One email with new jobs and events that fit what you saved.
            </p>
            <SegmentedControl
              label="Saved search email"
              options={FREQUENCIES}
              value={view.preferences.frequency}
              onValueChange={(frequency) =>
                void change({
                  action: "preferences",
                  frequency,
                  savedEventAlerts: view.preferences.savedEventAlerts,
                })
              }
            />
          </SettingsRow>
          {projectEmails === null ? null : (
            <SettingsRow className="flex items-center justify-between gap-4">
              <div>
                <p className={`text-foreground ${fi["setName"]}`}>
                  About your projects
                </p>
                <p className={`text-foreground-secondary ${fi["setBody"]}`}>
                  Email when someone opens what you shared, passes it on, or
                  asks you something.
                </p>
              </div>
              <Switch
                label="Email me about my projects"
                checked={projectEmails}
                onChange={(on) => void changeProjectEmails(on)}
              />
            </SettingsRow>
          )}
          <SettingsRow className="flex items-center justify-between gap-4">
            <div>
              <p className={`text-foreground ${fi["setName"]}`}>
                Changes to events you saved
              </p>
              <p className={`text-foreground-secondary ${fi["setBody"]}`}>
                Email when a saved event moves, changes venue, or is cancelled.
              </p>
            </div>
            <Switch
              label="Email me about changes to events I saved"
              checked={view.preferences.savedEventAlerts}
              disabled={saving}
              onChange={(savedEventAlerts) =>
                void change({
                  action: "preferences",
                  frequency: view.preferences.frequency,
                  savedEventAlerts,
                })
              }
            />
          </SettingsRow>
          <SettingsRow>
            <p className={`mb-2 text-foreground ${fi["setName"]}`}>
              Saved searches
            </p>
            {view.searches.length ? (
              <ul className="flex flex-col gap-3">
                {view.searches.map((search) => (
                  <li
                    key={search.id}
                    className="flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className={`text-foreground ${fi["setBody"]}`}>
                        “{search.query}”
                      </p>
                      <p
                        className={`text-foreground-secondary ${fi["setNote"]}`}
                      >
                        {search.layers
                          .map((layer) => LAYER_LABELS[layer])
                          .join(" and ")}
                        {" · "}
                        {search.interpretation}
                      </p>
                    </div>
                    <SettingsInlineAction
                      disabled={saving}
                      onClick={() =>
                        void change({ action: "remove-search", id: search.id })
                      }
                    >
                      Remove
                    </SettingsInlineAction>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={`text-foreground-secondary ${fi["setBody"]}`}>
                Search the map, then choose “Save this search” to get alerts.
              </p>
            )}
          </SettingsRow>
        </>
      )}
    </SectionCard>
  );
}

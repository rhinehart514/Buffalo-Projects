"use client";

import { useCallback, useEffect, useState } from "react";

import s from "../components/Settings.module.css";
import {
  SectionCard,
  SettingsInlineAction,
  SettingsLine,
  SettingsRow,
  SettingsWaiting,
} from "../components/SettingsAtoms";

import { InterestList } from "./InterestList";

import { AlertEmailVerification } from "@/alerts/AlertEmailVerification";
import { alertsRequest } from "@/alerts/client";
import type { AlertsView, DigestFrequency } from "@/alerts/contracts";
import { say } from "@/components/patterns/Say/say";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Switch } from "@/components/ui/Switch";
import { clientRequest } from "@/services/http/clientRequest";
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
  // Both reads settle before rows draw, so none appears late and moves the rest.
  const [projectsSettled, setProjectsSettled] = useState(false);

  useEffect(() => {
    clientRequest<{ muted: boolean; sending?: boolean }>("/api/builder/notices")
      // No switch for email that isn't going out.
      .then((setting) =>
        setProjectEmails(setting.sending ? !setting.muted : null),
      )
      .catch(() => setProjectEmails(null))
      .finally(() => setProjectsSettled(true));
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
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn’t change that. Try again.",
        irreversible: true,
      });
    }
  }

  useEffect(() => {
    request()
      .then(setView)
      .catch((error) => {
        setError(
          error instanceof Error
            ? error.message
            : "Saved searches couldn’t load.",
        );
      });
  }, [request]);

  const change = useCallback(
    async (mutation: Parameters<typeof request>[0]) => {
      setSaving(true);
      try {
        setView(await request(mutation));
      } catch (err) {
        say({
          look: "toast",
          tone: "failed",
          text:
            err instanceof Error
              ? err.message
              : "Couldn’t save that. Try again.",
          irreversible: true,
        });
      } finally {
        setSaving(false);
      }
    },
    [request],
  );

  return (
    <SectionCard id="alerts" title="Saved searches">
      {error ? (
        <SettingsRow>
          <p role="alert" className={s["errorText"]}>
            {error}
          </p>
        </SettingsRow>
      ) : !view || !projectsSettled ? (
        <SettingsWaiting what="saved searches" rows={4} />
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
          <SettingsLine
            name="Email me new matches"
            says="One email with new jobs and events for your saved searches."
            wide
          >
            <SegmentedControl
              label="Email me new matches"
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
          </SettingsLine>
          {projectEmails === null ? null : (
            <SettingsLine
              name="About your projects"
              says="Email when someone opens what you shared, passes it on, or asks you something."
            >
              <Switch
                label="Email me about my projects"
                checked={projectEmails}
                onChange={(on) => void changeProjectEmails(on)}
              />
            </SettingsLine>
          )}
          <SettingsLine
            name="Changes to events you saved"
            says="Email when a saved event moves, changes venue, or is cancelled."
          >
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
          </SettingsLine>
          {view.searches.length ? (
            <SettingsRow>
              <p className={s["name"]}>Your saved searches</p>
              <ul className="mt-1 flex flex-col">
                {view.searches.map((search) => (
                  <li key={search.id} className={s["bodyRow"]}>
                    <div className="min-w-0">
                      <p className={s["says"]}>“{search.query}”</p>
                      <p className={s["note"]}>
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
            </SettingsRow>
          ) : (
            <SettingsLine
              name="Your saved searches"
              says="Nothing yet. Search jobs or events, then press Save this search."
            />
          )}
          <InterestList />
        </>
      )}
    </SectionCard>
  );
}

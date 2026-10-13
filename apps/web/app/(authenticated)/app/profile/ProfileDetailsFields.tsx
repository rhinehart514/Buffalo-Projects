"use client";

import { useId, type ReactNode } from "react";

import styles from "./Introduction.module.css";
import {
  AI_TOOL_OPTIONS,
  AVAILABILITY_OPTIONS,
  BIO_MAX,
  DISCOVERY_FIELD_OPTIONS,
  DISCOVERY_ORG_OPTIONS,
  GRAD_YEAR_MAX,
  GRAD_YEAR_MIN,
  OPEN_TO_OPTIONS,
  SOCIAL_LINK_FIELDS,
  THEME_OPTIONS,
  type ProfileDetailsDraft,
} from "./profileDetails";

import { Checkbox as CheckboxControl } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";

function toggle<Value extends string>(
  list: readonly Value[],
  value: Value,
  on: boolean,
): Value[] {
  return on
    ? [...new Set([...list, value])]
    : list.filter((item) => item !== value);
}

function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <CheckboxControl
      className={styles["choice"]}
      checked={checked}
      onCheckedChange={onChange}
      label={children}
    />
  );
}

/**
 * The optional profile fields, grouped so the editor stays one screen tall:
 * "About you" starts open; the rest open on demand.
 */
export function ProfileDetailsFields({
  draft,
  onChange,
}: {
  draft: ProfileDetailsDraft;
  onChange: (next: ProfileDetailsDraft) => void;
}) {
  const id = useId();
  const set = <Key extends keyof ProfileDetailsDraft>(
    key: Key,
    value: ProfileDetailsDraft[Key],
  ) => onChange({ ...draft, [key]: value });

  return (
    <div className={styles["groups"]}>
      <details open>
        <summary>About you</summary>
        <label htmlFor={`${id}-bio`}>About</label>
        <Textarea
          id={`${id}-bio`}
          value={draft.bio}
          onChange={(event) => set("bio", event.target.value)}
          maxLength={BIO_MAX}
          rows={4}
          placeholder="A few sentences on what you build and why. Shown on your profile."
        />
        <fieldset className={styles["group"]}>
          <legend>Links</legend>
          {SOCIAL_LINK_FIELDS.map(({ key, label, placeholder }) => (
            <div key={key}>
              <label htmlFor={`${id}-link-${key}`}>{label}</label>
              <Input
                id={`${id}-link-${key}`}
                // Plain text so "github.com/me" is accepted and normalized
                // to https instead of blocked by native URL validation.
                type="text"
                inputMode="url"
                value={draft.links[key]}
                onChange={(event) =>
                  set("links", { ...draft.links, [key]: event.target.value })
                }
                placeholder={placeholder}
                maxLength={500}
              />
            </div>
          ))}
        </fieldset>
        <div className={styles["pair"]}>
          <div>
            <label htmlFor={`${id}-school`}>School or program</label>
            <Input
              id={`${id}-school`}
              value={draft.school}
              onChange={(event) => set("school", event.target.value)}
              maxLength={500}
              autoComplete="organization"
            />
          </div>
          <div>
            <label htmlFor={`${id}-grad`}>Graduation year</label>
            <Input
              id={`${id}-grad`}
              inputMode="numeric"
              value={draft.gradYear}
              onChange={(event) => set("gradYear", event.target.value)}
              placeholder={`${GRAD_YEAR_MIN}–${GRAD_YEAR_MAX}`}
              maxLength={4}
            />
          </div>
        </div>
      </details>

      <details>
        <summary>What you’re looking for</summary>
        <fieldset className={styles["group"]}>
          <legend>Open to</legend>
          <div className={styles["choices"]}>
            {OPEN_TO_OPTIONS.map(({ value, label }) => (
              <Checkbox
                key={value}
                checked={draft.openTo.includes(value)}
                onChange={(on) =>
                  set("openTo", toggle(draft.openTo, value, on))
                }
              >
                {label}
              </Checkbox>
            ))}
          </div>
        </fieldset>
        <label htmlFor={`${id}-availability`}>Looking for</label>
        <NativeSelect
          id={`${id}-availability`}
          value={draft.availability}
          onChange={(event) => {
            const next = AVAILABILITY_OPTIONS.find(
              ({ value }) => value === event.target.value,
            );
            set("availability", next?.value ?? "");
          }}
        >
          <option value="">Not set</option>
          {AVAILABILITY_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
        <label htmlFor={`${id}-roles`}>Roles you’re aiming for</label>
        <Input
          id={`${id}-roles`}
          value={draft.targetRoles}
          onChange={(event) => set("targetRoles", event.target.value)}
          placeholder="Product designer, frontend engineer"
          maxLength={500}
        />
        <p className={styles["caption"]}>Up to five, separated by commas.</p>
      </details>

      <details>
        <summary>How you work</summary>
        <fieldset className={styles["group"]}>
          <legend>AI tools you use</legend>
          <div className={styles["choices"]}>
            {AI_TOOL_OPTIONS.map(({ value, label }) => (
              <Checkbox
                key={value}
                checked={draft.aiTools.includes(value)}
                onChange={(on) =>
                  set("aiTools", toggle(draft.aiTools, value, on))
                }
              >
                {label}
              </Checkbox>
            ))}
          </div>
        </fieldset>
        <div className={styles["pair"]}>
          <div>
            <label htmlFor={`${id}-metric-value`}>Your number</label>
            <Input
              id={`${id}-metric-value`}
              value={draft.metricValue}
              onChange={(event) => set("metricValue", event.target.value)}
              placeholder="1,200"
              maxLength={500}
            />
          </div>
          <div>
            <label htmlFor={`${id}-metric-label`}>What it measures</label>
            <Input
              id={`${id}-metric-label`}
              value={draft.metricLabel}
              onChange={(event) => set("metricLabel", event.target.value)}
              placeholder="weekly users"
              maxLength={500}
            />
          </div>
        </div>
        <p className={styles["caption"]}>
          One number you’re proud of. It appears on your profile’s share image.
        </p>
      </details>

      <details>
        <summary>Appearance and discovery</summary>
        <label htmlFor={`${id}-theme`}>Profile theme</label>
        <NativeSelect
          id={`${id}-theme`}
          value={draft.theme}
          onChange={(event) => {
            const next = THEME_OPTIONS.find(
              ({ value }) => value === event.target.value,
            );
            if (next) {
              set("theme", next.value);
            }
          }}
        >
          {THEME_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
        <Checkbox
          checked={draft.showInDirectory}
          onChange={(on) => set("showInDirectory", on)}
        >
          List my public profile in the builder directory
        </Checkbox>
        <p className={styles["caption"]}>
          Only applies while your profile is public. Turning it off keeps your
          profile reachable by its link.
        </p>
        <fieldset className={styles["group"]}>
          <legend>Organization discovery</legend>
          <Checkbox
            checked={draft.discovery.enabled}
            onChange={(on) =>
              set("discovery", { ...draft.discovery, enabled: on })
            }
          >
            Let approved organizations find me
          </Checkbox>
          <p className={styles["caption"]}>
            Separate from profile visibility. It never publishes your profile or
            private projects.
          </p>
          {draft.discovery.enabled ? (
            <>
              <p className={styles["subhead"]}>Who can find you</p>
              <div className={styles["choices"]}>
                {DISCOVERY_ORG_OPTIONS.map(({ value, label }) => (
                  <Checkbox
                    key={value}
                    checked={draft.discovery.allowedOrgTypes.includes(value)}
                    onChange={(on) =>
                      set("discovery", {
                        ...draft.discovery,
                        allowedOrgTypes: toggle(
                          draft.discovery.allowedOrgTypes,
                          value,
                          on,
                        ),
                      })
                    }
                  >
                    {label}
                  </Checkbox>
                ))}
              </div>
              <p className={styles["subhead"]}>What they can search by</p>
              <div className={styles["choices"]}>
                {DISCOVERY_FIELD_OPTIONS.map(({ value, label }) => (
                  <Checkbox
                    key={value}
                    checked={draft.discovery.searchableFields[value]}
                    onChange={(on) =>
                      set("discovery", {
                        ...draft.discovery,
                        searchableFields: {
                          ...draft.discovery.searchableFields,
                          [value]: on,
                        },
                      })
                    }
                  >
                    {label}
                  </Checkbox>
                ))}
              </div>
            </>
          ) : null}
        </fieldset>
      </details>
    </div>
  );
}

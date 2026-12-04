"use client";

import { useState } from "react";

import { AvatarUpload } from "../components/AvatarUpload";
import { PageState } from "../components/PageState";
import s from "../components/Settings.module.css";
import { SettingsField, SettingsInput } from "../components/SettingsAtoms";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import type { Builder } from "@/domain/builderContract";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { clientRequest } from "@/lib/http/clientRequest";
import { emitBuilderChanged } from "@/lib/projectEvents";
import { usePublicPagesOpen } from "@/profile/ProfileShell";

/** "Nov 4, 2026": the day an account began. */
const JOINED = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** The builder's createdAt: a Date in the contract, an ISO string over the wire. */
function joined(at: Date | string): string | null {
  const day = new Date(at);
  return Number.isNaN(day.getTime()) ? null : JOINED.format(day);
}

/** A new handle on its own, or the name, one line and picture that changed. */
type IdentityWrite = { handle: string } | Readonly<Record<string, string>>;

/** The longest name and one-liner the builder API keeps. */
const NAME_MAX = 100;
const ONE_LINER_MAX = 280;

async function save(body: IdentityWrite): Promise<Builder> {
  const { builder } = await clientRequest<{ builder?: Builder }>(
    "/api/builder",
    { method: "PUT", body: JSON.stringify(body) },
    "Couldn’t save. Your edits are still here.",
  );
  if (!builder) {
    throw new Error("Couldn’t confirm the save. Try again.");
  }
  return builder;
}

/**
 * Who you are, said where you change it: your name, your one line, your
 * picture and your handle, the address of your page.
 */
export function IdentitySection({
  builder,
  onSaved,
}: {
  builder: Builder;
  onSaved: (builder: Builder) => void;
}) {
  const [name, setName] = useState(builder.name);
  const [oneLiner, setOneLiner] = useState(builder.oneLiner ?? "");
  const [handle, setHandle] = useState(builder.handle);
  const [picture, setPicture] = useState(builder.avatarUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = usePublicPagesOpen();
  const since = builder.createdAt ? joined(builder.createdAt) : null;

  // What changed besides the handle, said in one write.
  const fields: ReadonlyArray<readonly [string, string, string]> = [
    ["name", name.trim(), builder.name],
    ["oneLiner", oneLiner.trim(), builder.oneLiner ?? ""],
    ["avatarUrl", picture, builder.avatarUrl ?? ""],
  ];
  const said: Readonly<Record<string, string>> = Object.fromEntries(
    fields
      .filter(([, now, was]) => now !== was)
      .map(([field, now]) => [field, now]),
  );
  const dirty =
    handle.trim() !== builder.handle || Object.keys(said).length > 0;
  const ready = handle.trim().length >= 3 && name.trim().length > 0;

  async function submit() {
    setBusy(true);
    setError("");
    try {
      let current = builder;
      // A new handle is its own write, so a taken one never half-saves the rest.
      if (handle.trim() !== builder.handle) {
        current = await save({ handle: handle.trim() });
        onSaved(current);
      }
      if (Object.keys(said).length > 0) {
        current = await save(said);
        onSaved(current);
      }
      emitBuilderChanged();
      say({ look: "toast", tone: "done", text: "Saved.", irreversible: true });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Couldn’t save. Your edits are still here.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      aria-label="You"
      className={s["block"]}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <AvatarUpload
        userId={builder.uid}
        name={builder.name}
        currentAvatarUrl={picture}
        onUploadComplete={setPicture}
      >
        <p className={s["whoName"]}>{builder.name || "Your name"}</p>
        <p className={s["whoMeta"]}>
          <span>@{builder.handle}</span>
          <PageState
            privacy={resolveBuilderPrivacy(builder.privacy)}
            open={open}
          />
          {since ? <span>Joined {since}</span> : null}
        </p>
      </AvatarUpload>
      <SettingsField id="settings-name" label="Name">
        <SettingsInput
          id="settings-name"
          value={name}
          onChange={setName}
          maxLength={NAME_MAX}
          disabled={busy}
        />
      </SettingsField>
      <SettingsField id="settings-one-liner" label="One line">
        <SettingsInput
          id="settings-one-liner"
          value={oneLiner}
          onChange={setOneLiner}
          maxLength={ONE_LINER_MAX}
          placeholder="What you make, know or are working toward"
          disabled={busy}
        />
      </SettingsField>
      <SettingsField id="settings-handle" label="Handle">
        <SettingsInput
          id="settings-handle"
          value={handle}
          onChange={setHandle}
          disabled={busy}
        />
      </SettingsField>
      {error ? (
        <p role="alert" className={s["errorText"]}>
          {error}
        </p>
      ) : null}
      <div className={s["formActions"]}>
        <Button
          type="submit"
          variant={dirty && ready && !busy ? "primary" : "secondary"}
          size="md"
          disabled={busy || !dirty || !ready}
          status={busy ? "pending" : undefined}
        >
          {busy ? "Saving…" : "Save"}
        </Button>
        {dirty && !busy ? (
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={() => {
              setName(builder.name);
              setOneLiner(builder.oneLiner ?? "");
              setHandle(builder.handle);
              setPicture(builder.avatarUrl ?? "");
              setError("");
            }}
          >
            Discard
          </Button>
        ) : null}
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";

import { AvatarUpload } from "../components/AvatarUpload";
import s from "../components/Settings.module.css";
import { SettingsField, SettingsInput } from "../components/SettingsAtoms";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import type { Builder } from "@/domain/builderContract";
import { clientRequest } from "@/lib/http/clientRequest";
import { emitBuilderChanged } from "@/lib/projectEvents";

const ONE_LINER_MAX = 280;

type IdentityWrite =
  | { handle: string }
  | { name: string; oneLiner: string; avatarUrl: string };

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
 * Who you are on Buffalo Projects: picture, name, handle and one line. The
 * handle is the address of the public page, which stays closed until public
 * pages open; renaming it is still yours to do.
 */
export function IdentitySection({
  builder,
  onSaved,
}: {
  builder: Builder;
  onSaved: (builder: Builder) => void;
}) {
  const [name, setName] = useState(builder.name);
  const [handle, setHandle] = useState(builder.handle);
  const [line, setLine] = useState(builder.oneLiner ?? "");
  const [picture, setPicture] = useState(builder.avatarUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const dirty =
    name.trim() !== builder.name ||
    handle.trim() !== builder.handle ||
    line.trim() !== (builder.oneLiner ?? "") ||
    picture !== (builder.avatarUrl ?? "");
  const ready = name.trim().length > 0 && handle.trim().length >= 3;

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
      const saved = await save({
        name: name.trim(),
        oneLiner: line.trim(),
        avatarUrl: picture,
      });
      onSaved(saved);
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
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <AvatarUpload
        userId={builder.uid}
        name={name || builder.name}
        currentAvatarUrl={picture}
        onUploadComplete={setPicture}
      />
      <SettingsField id="settings-name" label="Name">
        <SettingsInput
          id="settings-name"
          value={name}
          onChange={setName}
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
      <SettingsField id="settings-line" label="In one line">
        <SettingsInput
          id="settings-line"
          value={line}
          onChange={(next) => setLine(next.slice(0, ONE_LINER_MAX))}
          placeholder="What you make, know or are working toward"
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
              setHandle(builder.handle);
              setLine(builder.oneLiner ?? "");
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

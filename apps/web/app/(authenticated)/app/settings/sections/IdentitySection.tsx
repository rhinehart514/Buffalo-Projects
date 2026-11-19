"use client";

import Link from "next/link";
import { useState } from "react";

import { AvatarUpload } from "../components/AvatarUpload";
import s from "../components/Settings.module.css";
import { SettingsField, SettingsInput } from "../components/SettingsAtoms";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import type { Builder } from "@/domain/builderContract";
import { clientRequest } from "@/lib/http/clientRequest";
import { emitBuilderChanged } from "@/lib/projectEvents";
import fi from "@/profile/Instrument.module.css";

type IdentityWrite = { handle: string } | { avatarUrl: string };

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
 * The account side of who you are: your picture and your handle, the address
 * of your page. Your name and one line are said on the page itself, where
 * you see them as visitors will, so here they are read back with a way there.
 */
export function IdentitySection({
  builder,
  onSaved,
}: {
  builder: Builder;
  onSaved: (builder: Builder) => void;
}) {
  const [handle, setHandle] = useState(builder.handle);
  const [picture, setPicture] = useState(builder.avatarUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const dirty =
    handle.trim() !== builder.handle || picture !== (builder.avatarUrl ?? "");
  const ready = handle.trim().length >= 3;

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
      if (picture !== (builder.avatarUrl ?? "")) {
        current = await save({ avatarUrl: picture });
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
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className={s["row"]}>
        <div className={s["rowText"]}>
          <p className={s["name"]}>{builder.name}</p>
          <p className={s["says"]}>{builder.oneLiner || "No one-liner yet"}</p>
        </div>
        <Link
          href={`/b/${encodeURIComponent(builder.handle)}`}
          className={fi["quiet"]}
        >
          Edit on your page
        </Link>
      </div>
      <AvatarUpload
        userId={builder.uid}
        name={builder.name}
        currentAvatarUrl={picture}
        onUploadComplete={setPicture}
      />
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

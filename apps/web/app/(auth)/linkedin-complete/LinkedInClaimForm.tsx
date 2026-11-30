"use client";

import {
  AuthInlineButton,
  AuthInput,
  AuthSubmitButton,
} from "@/components/auth/FocusShell";
import { HandleInput, type HandleStatus } from "@/components/auth/HandleInput";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Lock } from "@/icons";

interface LinkedInClaimFormProps {
  avatarUrl: string | null;
  name: string;
  setName: (next: string) => void;
  handle: string;
  setHandle: (next: string) => void;
  setHandleStatus: (next: HandleStatus) => void;
  email: string;
  suggestions: string[];
  submitting: boolean;
  canSubmit: boolean;
  onSubmit: () => void;
}

export function LinkedInClaimForm({
  avatarUrl,
  name,
  setName,
  handle,
  setHandle,
  setHandleStatus,
  email,
  suggestions,
  submitting,
  canSubmit,
  onSubmit,
}: LinkedInClaimFormProps) {
  return (
    <>
      <div className="mb-6 flex flex-col items-center gap-1.5">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="Profile"
            className="size-16 rounded-full border border-line object-cover"
          />
        ) : (
          <div className="flex size-16 items-center justify-center rounded-full border border-line bg-well/45 text-title font-medium text-ink-2">
            {(name || "?").charAt(0).toUpperCase()}
          </div>
        )}
        <AuthInlineButton
          aria-label="Change profile photo"
          onClick={() =>
            say({
              look: "toast",
              tone: "note",
              text: "Photo changes are managed from Settings.",
              irreversible: true,
            })
          }
        >
          Change photo
        </AuthInlineButton>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="flex flex-col gap-4"
      >
        <AuthInput
          id="name"
          type="text"
          label="Name"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoComplete="name"
          disabled={submitting}
        />

        <div className="flex flex-col gap-2">
          <HandleInput
            id="handle"
            label="Choose your handle"
            value={handle}
            onChange={setHandle}
            onStatusChange={setHandleStatus}
            autoFocus
          />
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <Button
                  key={s}
                  type="button"
                  onClick={() => setHandle(s)}
                  variant="secondary"
                  size="sm"
                  className="rounded-full text-micro text-ink-2 hover:text-ink"
                >
                  {s}
                </Button>
              ))}
            </div>
          )}
        </div>

        <AuthInput
          id="email"
          type="email"
          label="Email"
          value={email}
          readOnly
          aria-readonly="true"
          disabled
          title="Email comes from your LinkedIn account."
          rightSlot={
            <Lock
              className="size-3.5 text-ink-2"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          }
        />

        <AuthSubmitButton disabled={!canSubmit} isLoading={submitting}>
          Claim my profile
        </AuthSubmitButton>
      </form>
    </>
  );
}

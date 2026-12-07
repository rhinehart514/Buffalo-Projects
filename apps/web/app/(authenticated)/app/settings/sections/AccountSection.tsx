"use client";

import { useState } from "react";

import s from "../components/Settings.module.css";
import {
  SettingsInlineAction,
  SettingsInput,
  SettingsLine,
  SettingsUnder,
} from "../components/SettingsAtoms";

import { Button } from "@/components/ui/Button";

export interface EmailChangeRequest {
  newEmail: string;
  currentPassword: string;
}

export interface PasswordChangeRequest {
  newPassword: string;
  currentPassword: string;
}

interface AccountSectionProps {
  userEmail: string | null | undefined;
  onChangeEmail: (request: EmailChangeRequest) => Promise<string | null>;
  onChangePassword: (request: PasswordChangeRequest) => Promise<string | null>;
  /** Signs this browser out; rejects when it couldn't. */
  onSignOut?: () => Promise<void>;
}

export function AccountSection({
  userEmail,
  onChangeEmail,
  onChangePassword,
  onSignOut,
}: AccountSectionProps) {
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const [emailEdit, setEmailEdit] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [emailCurrentPwd, setEmailCurrentPwd] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [savingEmail, setSavingEmail] = useState(false);
  const [pwdEdit, setPwdEdit] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  async function submitEmail() {
    setEmailError(null);
    if (!newEmail || newEmail !== confirmEmail) {
      setEmailError("Emails do not match.");
      return;
    }
    if (!emailCurrentPwd) {
      setEmailError("Enter your current password.");
      return;
    }
    setSavingEmail(true);
    try {
      const error = await onChangeEmail({
        newEmail: newEmail.trim().toLowerCase(),
        currentPassword: emailCurrentPwd,
      });
      if (error) {
        setEmailError(error);
        return;
      }
      setEmailEdit(false);
      setNewEmail("");
      setConfirmEmail("");
      setEmailCurrentPwd("");
    } catch {
      setEmailError("Could not request the email change. Try again.");
    } finally {
      setSavingEmail(false);
    }
  }

  async function submitPassword() {
    setPwdError(null);
    if (newPwd !== confirmPwd) {
      setPwdError("Passwords do not match.");
      return;
    }
    if (newPwd.length < 8) {
      setPwdError("Password must be at least 8 characters.");
      return;
    }
    if (!/[A-Z]/.test(newPwd)) {
      setPwdError("Password must contain an uppercase letter.");
      return;
    }
    if (!/[0-9]/.test(newPwd)) {
      setPwdError("Password must contain a number.");
      return;
    }
    if (!currentPwd) {
      setPwdError("Enter your current password.");
      return;
    }
    setSavingPwd(true);
    try {
      const error = await onChangePassword({
        newPassword: newPwd,
        currentPassword: currentPwd,
      });
      if (error) {
        setPwdError(error);
        return;
      }
      setPwdEdit(false);
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
    } catch {
      setPwdError("Could not update password. Try again.");
    } finally {
      setSavingPwd(false);
    }
  }

  return (
    <>
      <SettingsLine name="Email" says={userEmail ?? "—"}>
        <SettingsInlineAction onClick={() => setEmailEdit((value) => !value)}>
          {emailEdit ? "Cancel" : "Change"}
        </SettingsInlineAction>
      </SettingsLine>
      {emailEdit ? (
        <SettingsUnder>
          <div className="flex flex-col gap-2" aria-live="polite">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <SettingsInput
                id="settings-new-email"
                ariaLabel="New email"
                type="email"
                value={newEmail}
                onChange={setNewEmail}
                placeholder="New email"
              />
              <SettingsInput
                id="settings-confirm-email"
                ariaLabel="Confirm new email"
                type="email"
                value={confirmEmail}
                onChange={setConfirmEmail}
                placeholder="Confirm new email"
              />
            </div>
            <SettingsInput
              id="settings-email-current-pwd"
              ariaLabel="Current password for email change"
              type="password"
              value={emailCurrentPwd}
              onChange={setEmailCurrentPwd}
              placeholder="Current password"
            />
            {emailError ? (
              <p role="alert" className={s["errorText"]}>
                {emailError}
              </p>
            ) : null}
            <div className="flex justify-end">
              <Button
                type="button"
                disabled={savingEmail}
                working={savingEmail ? "Updating" : undefined}
                onClick={() => void submitEmail()}
                variant="move"
              >
                Update email
              </Button>
            </div>
          </div>
        </SettingsUnder>
      ) : null}

      <SettingsLine name="Password" says="••••••••••">
        <SettingsInlineAction onClick={() => setPwdEdit((value) => !value)}>
          {pwdEdit ? "Cancel" : "Change"}
        </SettingsInlineAction>
      </SettingsLine>
      {pwdEdit ? (
        <SettingsUnder>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            <SettingsInput
              id="settings-current-pwd"
              ariaLabel="Current password"
              type="password"
              value={currentPwd}
              onChange={setCurrentPwd}
              placeholder="Current"
            />
            <SettingsInput
              id="settings-new-pwd"
              ariaLabel="New password"
              type="password"
              value={newPwd}
              onChange={setNewPwd}
              placeholder="New"
            />
            <SettingsInput
              id="settings-confirm-pwd"
              ariaLabel="Confirm new password"
              type="password"
              value={confirmPwd}
              onChange={setConfirmPwd}
              placeholder="Confirm"
            />
          </div>
          <p className={s["note"]}>8+ characters, 1 uppercase, 1 number.</p>
          {pwdError ? (
            <p role="alert" className={s["errorText"]}>
              {pwdError}
            </p>
          ) : null}
          <div className="flex justify-end">
            <Button
              type="button"
              disabled={savingPwd}
              working={savingPwd ? "Updating" : undefined}
              onClick={() => void submitPassword()}
              variant="move"
            >
              Update password
            </Button>
          </div>
        </SettingsUnder>
      ) : null}

      {onSignOut ? (
        <>
          <SettingsLine name="This browser" says="Signed in">
            <SettingsInlineAction
              disabled={signingOut}
              onClick={() => {
                setSigningOut(true);
                setSignOutFailed(false);
                onSignOut().catch(() => {
                  setSigningOut(false);
                  setSignOutFailed(true);
                });
              }}
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </SettingsInlineAction>
          </SettingsLine>
          {signOutFailed ? (
            <SettingsUnder>
              <p role="alert" className={s["errorText"]}>
                Couldn&rsquo;t sign out. Check your connection and try again.
              </p>
            </SettingsUnder>
          ) : null}
        </>
      ) : null}
    </>
  );
}

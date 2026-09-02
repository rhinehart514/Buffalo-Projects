"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  SectionCard,
  SettingsInlineAction,
  SettingsInput,
  SettingsRow,
} from "../components/SettingsAtoms";

import { Button } from "@/components/ui";
import { ExternalLink } from "@/icons";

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
  initialHandle: string;
  onChangeEmail: (request: EmailChangeRequest) => Promise<string | null>;
  onChangePassword: (request: PasswordChangeRequest) => Promise<string | null>;
  onSaveHandle: (handle: string) => Promise<boolean>;
}

export function AccountSection({
  userEmail,
  initialHandle,
  onChangeEmail,
  onChangePassword,
  onSaveHandle,
}: AccountSectionProps) {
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
  const [handleEdit, setHandleEdit] = useState(false);
  const [handle, setHandle] = useState(initialHandle);
  const [savedHandle, setSavedHandle] = useState(initialHandle);
  const [savingAccount, setSavingAccount] = useState(false);

  useEffect(() => {
    if (!handleEdit) {
      setHandle(initialHandle);
      setSavedHandle(initialHandle);
    }
  }, [handleEdit, initialHandle]);

  const normalizedHandle = handle.trim();
  const accountDirty = handle !== savedHandle;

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
    } finally {
      setSavingPwd(false);
    }
  }

  async function submitHandle() {
    setSavingAccount(true);
    try {
      if (await onSaveHandle(normalizedHandle)) {
        setHandle(normalizedHandle);
        setSavedHandle(normalizedHandle);
        setHandleEdit(false);
      }
    } finally {
      setSavingAccount(false);
    }
  }

  return (
    <SectionCard id="account" title="Account">
      <SettingsRow>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground-secondary">
              Email
            </p>
            <p className="mt-1 truncate text-sm text-foreground">
              {userEmail ?? "—"}
            </p>
          </div>
          <SettingsInlineAction onClick={() => setEmailEdit((value) => !value)}>
            {emailEdit ? "Cancel" : "Change"}
          </SettingsInlineAction>
        </div>
        {emailEdit ? (
          <div className="mt-3 flex flex-col gap-2" aria-live="polite">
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
              <p role="alert" className="text-xs text-destructive">
                {emailError}
              </p>
            ) : null}
            <div className="flex justify-end">
              <Button
                type="button"
                disabled={savingEmail}
                status={savingEmail ? "pending" : undefined}
                onClick={() => void submitEmail()}
                variant="secondary"
                size="md"
              >
                {savingEmail ? "Updating..." : "Update email"}
              </Button>
            </div>
          </div>
        ) : null}
      </SettingsRow>

      <SettingsRow>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground-secondary">
              Password
            </p>
            <p className="mt-1 text-sm text-foreground">••••••••••</p>
          </div>
          <SettingsInlineAction onClick={() => setPwdEdit((value) => !value)}>
            {pwdEdit ? "Cancel" : "Update password"}
          </SettingsInlineAction>
        </div>
        {pwdEdit ? (
          <div className="mt-3 flex flex-col gap-2">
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
            <p className="text-xs text-foreground-secondary">
              8+ characters, 1 uppercase, 1 number.
            </p>
            {pwdError ? (
              <p role="alert" className="text-xs text-destructive">
                {pwdError}
              </p>
            ) : null}
            <div className="flex justify-end">
              <Button
                type="button"
                disabled={savingPwd}
                status={savingPwd ? "pending" : undefined}
                onClick={() => void submitPassword()}
                variant="secondary"
                size="md"
              >
                {savingPwd ? "Updating..." : "Update password"}
              </Button>
            </div>
          </div>
        ) : null}
      </SettingsRow>

      <SettingsRow>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground-secondary">
              Handle
            </p>
            <p className="mt-1 truncate text-sm text-foreground-secondary">
              buffaloprojects.com/b/{handle || "—"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {normalizedHandle ? (
              <Button
                asChild
                variant="secondary"
                size="sm"
                leftIcon={<ExternalLink size={14} />}
              >
                <Link href={`/b/${normalizedHandle}`}>Open page</Link>
              </Button>
            ) : null}
            <SettingsInlineAction
              onClick={() => setHandleEdit((value) => !value)}
            >
              {handleEdit ? "Cancel" : "Change"}
            </SettingsInlineAction>
          </div>
        </div>
        {handleEdit ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <SettingsInput
              id="settings-handle"
              ariaLabel="Handle"
              value={handle}
              onChange={setHandle}
              placeholder="handle"
            />
            <span
              className={`inline-block size-2 rounded-full ${handle.length >= 3 ? "bg-success" : "bg-warning"}`}
              aria-label={
                handle.length >= 3 ? "Handle valid" : "Handle too short"
              }
            />
          </div>
        ) : null}
      </SettingsRow>

      <div className="flex justify-end pt-1">
        <Button
          type="button"
          disabled={!accountDirty || savingAccount}
          status={savingAccount ? "pending" : undefined}
          onClick={() => void submitHandle()}
          variant="secondary"
          size="lg"
        >
          {savingAccount ? "Saving..." : "Save account changes"}
        </Button>
      </div>
    </SectionCard>
  );
}

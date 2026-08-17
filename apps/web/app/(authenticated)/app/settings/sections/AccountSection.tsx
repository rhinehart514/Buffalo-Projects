"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import type { Dispatch, SetStateAction } from "react";

import {
  SectionCard,
  SettingsInlineAction,
  SettingsInput,
  SettingsRow,
} from "../components/SettingsAtoms";

import { Button } from "@/components/ui/Button";

interface AccountSectionProps {
  userEmail: string | null | undefined;

  // Email edit
  emailEdit: boolean;
  setEmailEdit: Dispatch<SetStateAction<boolean>>;
  newEmail: string;
  setNewEmail: Dispatch<SetStateAction<string>>;
  confirmEmail: string;
  setConfirmEmail: Dispatch<SetStateAction<string>>;
  emailCurrentPwd: string;
  setEmailCurrentPwd: Dispatch<SetStateAction<string>>;
  emailError: string | null;
  savingEmail: boolean;
  onChangeEmail: () => void;

  // Password edit
  pwdEdit: boolean;
  setPwdEdit: Dispatch<SetStateAction<boolean>>;
  currentPwd: string;
  setCurrentPwd: Dispatch<SetStateAction<string>>;
  newPwd: string;
  setNewPwd: Dispatch<SetStateAction<string>>;
  confirmPwd: string;
  setConfirmPwd: Dispatch<SetStateAction<string>>;
  pwdError: string | null;
  savingPwd: boolean;
  onChangePassword: () => void;

  // Handle edit
  handleEdit: boolean;
  setHandleEdit: Dispatch<SetStateAction<boolean>>;
  handle: string;
  setHandle: Dispatch<SetStateAction<string>>;

  // LinkedIn
  linkedinConnected: boolean;
  onLinkedInToggle: () => void;

  // Save bar
  accountDirty: boolean;
  savingAccount: boolean;
  onSaveAccount: () => void;
}

export function AccountSection(props: AccountSectionProps) {
  const {
    userEmail,
    emailEdit,
    setEmailEdit,
    newEmail,
    setNewEmail,
    confirmEmail,
    setConfirmEmail,
    emailCurrentPwd,
    setEmailCurrentPwd,
    emailError,
    savingEmail,
    onChangeEmail,
    pwdEdit,
    setPwdEdit,
    currentPwd,
    setCurrentPwd,
    newPwd,
    setNewPwd,
    confirmPwd,
    setConfirmPwd,
    pwdError,
    savingPwd,
    onChangePassword,
    handleEdit,
    setHandleEdit,
    handle,
    setHandle,
    linkedinConnected,
    onLinkedInToggle,
    accountDirty,
    savingAccount,
    onSaveAccount,
  } = props;
  const normalizedHandle = handle.trim();

  return (
    <SectionCard id="account" title="Account">
      {/* Email */}
      <SettingsRow>
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-foreground-secondary">
              Email
            </p>
            <p className="mt-1 truncate text-[14px] text-foreground">
              {userEmail ?? "—"}
            </p>
          </div>
          <SettingsInlineAction onClick={() => setEmailEdit((v) => !v)}>
            {emailEdit ? "Cancel" : "Change"}
          </SettingsInlineAction>
        </div>
        {emailEdit && (
          <div className="mt-3 flex flex-col gap-2">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <SettingsInput
                id="settings-new-email"
                type="email"
                value={newEmail}
                onChange={setNewEmail}
                placeholder="New email"
              />
              <SettingsInput
                id="settings-confirm-email"
                type="email"
                value={confirmEmail}
                onChange={setConfirmEmail}
                placeholder="Confirm new email"
              />
            </div>
            <SettingsInput
              id="settings-email-current-pwd"
              type="password"
              value={emailCurrentPwd}
              onChange={setEmailCurrentPwd}
              placeholder="Current password"
            />
            {emailError && (
              <p className="text-[12px] text-destructive">{emailError}</p>
            )}
            <div className="flex justify-end">
              <Button
                type="button"
                disabled={savingEmail}
                onClick={onChangeEmail}
                variant="secondary"
                size="md"
              >
                {savingEmail ? "Updating..." : "Update email"}
              </Button>
            </div>
          </div>
        )}
      </SettingsRow>

      {/* Password */}
      <SettingsRow>
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-foreground-secondary">
              Password
            </p>
            <p className="mt-1 text-[14px] text-foreground">••••••••••</p>
          </div>
          <SettingsInlineAction onClick={() => setPwdEdit((v) => !v)}>
            {pwdEdit ? "Cancel" : "Update password"}
          </SettingsInlineAction>
        </div>
        {pwdEdit && (
          <div className="mt-3 flex flex-col gap-2">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              <SettingsInput
                id="settings-current-pwd"
                type="password"
                value={currentPwd}
                onChange={setCurrentPwd}
                placeholder="Current"
              />
              <SettingsInput
                id="settings-new-pwd"
                type="password"
                value={newPwd}
                onChange={setNewPwd}
                placeholder="New"
              />
              <SettingsInput
                id="settings-confirm-pwd"
                type="password"
                value={confirmPwd}
                onChange={setConfirmPwd}
                placeholder="Confirm"
              />
            </div>
            <p className="text-[12px] text-foreground-secondary">
              8+ characters, 1 uppercase, 1 number.
            </p>
            {pwdError && (
              <p className="text-[12px] text-destructive">{pwdError}</p>
            )}
            <div className="flex justify-end">
              <Button
                type="button"
                disabled={savingPwd}
                onClick={onChangePassword}
                variant="secondary"
                size="md"
              >
                {savingPwd ? "Updating..." : "Update password"}
              </Button>
            </div>
          </div>
        )}
      </SettingsRow>

      {/* Handle */}
      <SettingsRow>
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-foreground-secondary">
              Handle
            </p>
            <p className="mt-1 truncate font-mono text-[13px] text-foreground-secondary">
              buffaloprojects.com/b/{handle || "—"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {normalizedHandle && (
              <Button
                asChild
                variant="secondary"
                size="sm"
                leftIcon={<ExternalLink size={14} />}
              >
                <Link href={`/b/${normalizedHandle}`}>Open page</Link>
              </Button>
            )}
            <SettingsInlineAction onClick={() => setHandleEdit((v) => !v)}>
              {handleEdit ? "Cancel" : "Change"}
            </SettingsInlineAction>
          </div>
        </div>
        {handleEdit && (
          <div className="mt-3 flex items-center gap-3">
            <SettingsInput
              id="settings-handle"
              value={handle}
              onChange={setHandle}
              placeholder="handle"
            />
            <span
              className={`inline-block size-2 rounded-full ${
                handle.length >= 3 ? "bg-success" : "bg-warning"
              }`}
              aria-label={
                handle.length >= 3 ? "Handle valid" : "Handle too short"
              }
            />
          </div>
        )}
      </SettingsRow>

      {/* LinkedIn */}
      <SettingsRow className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={`inline-block size-2 rounded-full ${
              linkedinConnected ? "bg-success" : "bg-foreground-secondary"
            }`}
          />
          <p className="text-[14px] text-foreground">LinkedIn</p>
        </div>
        <SettingsInlineAction onClick={onLinkedInToggle}>
          {linkedinConnected ? "Disconnect" : "Connect"}
        </SettingsInlineAction>
      </SettingsRow>

      <div className="flex justify-end pt-1">
        <Button
          type="button"
          disabled={!accountDirty || savingAccount}
          onClick={onSaveAccount}
          variant="secondary"
          size="lg"
        >
          {savingAccount ? "Saving..." : "Save account changes"}
        </Button>
      </div>
    </SectionCard>
  );
}

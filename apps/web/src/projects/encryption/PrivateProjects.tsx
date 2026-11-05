"use client";

import { useEffect, useRef, useState } from "react";

import {
  encryptedProjectRecordSchema,
  encryptedVaultSchema,
  privateProjectDetailsSchema,
} from "./contracts";
import type {
  EncryptedProjectRecord,
  EncryptedVault,
  PrivateProjectDetails,
} from "./contracts";
import { forgetKey, rememberedKey, rememberKey } from "./device";
import { decryptContent, encryptContent } from "./envelope";
import {
  createRecoveryKey,
  createVault,
  importRecoveryKey,
  projectKey,
  verifyVaultKey,
} from "./keys";
import styles from "./PrivateProjects.module.css";

import { RocketLoader } from "@/components/status/RocketLoader";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { getIdToken } from "@/lib/http/getIdToken";
import { useAuthStore } from "@/stores/authStore";

type Readable = {
  record: EncryptedProjectRecord;
  details: PrivateProjectDetails;
};
const blank: PrivateProjectDetails = { title: "", description: "", links: "" };

async function sync(uid: string, method = "GET", body?: unknown) {
  const token = await getIdToken();
  if (!token || useAuthStore.getState().user?.uid !== uid) {
    throw new Error("Sign in again before syncing Projects.");
  }
  const response = await fetch("/api/builder/encrypted-projects", {
    method,
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    if (response.status === 409) {
      throw new Error(
        "Another device changed these Projects. Lock and unlock to load the latest version; copy any unsaved changes first.",
      );
    }
    throw new Error(
      "Encrypted sync could not complete. Your changes have not been saved.",
    );
  }
  return response.json() as Promise<{
    vault: EncryptedVault | null;
    records: EncryptedProjectRecord[];
  }>;
}

export function PrivateProjects() {
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  if (loading) {
    return (
      <div className={styles["page"]}>
        <RocketLoader message="Loading your account" />
      </div>
    );
  }
  if (!user) {
    return (
      <section className={styles["page"]}>
        <h1>Your private Projects</h1>
        <p>Sign in to sync your encrypted Projects.</p>
        <ButtonLink href="/signin?redirect=%2Fapp%2Fprivate">
          Sign in
        </ButtonLink>
      </section>
    );
  }
  return <PrivateProjectsForUser key={user.uid} uid={user.uid} />;
}

function PrivateProjectsForUser({ uid }: { uid: string }) {
  const [loading, setLoading] = useState(true);
  const [vault, setVault] = useState<EncryptedVault | null>(null);
  const [records, setRecords] = useState<EncryptedProjectRecord[]>([]);
  const [root, setRoot] = useState<CryptoKey | null>(null);
  const [projects, setProjects] = useState<Readable[]>([]);
  const [recovery, setRecovery] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState<PrivateProjectDetails>(blank);
  const [selected, setSelected] = useState<EncryptedProjectRecord | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const alive = useRef(true);

  async function reveal(
    key: CryptoKey,
    manifest: EncryptedVault,
    encrypted: EncryptedProjectRecord[],
  ) {
    await verifyVaultKey(key, uid, manifest);
    const readable = await Promise.all(
      encrypted.map(async (record) => {
        if (record.vaultId !== manifest.id) {
          throw new Error(
            "An encrypted Project belongs to a different key set.",
          );
        }
        const bytes = await decryptContent(
          record.content,
          await projectKey(key, uid, record.id),
          {
            projectId: record.id,
            recordId: record.id,
            revision: record.revision,
            kind: "project",
          },
        );
        return {
          record,
          details: privateProjectDetailsSchema.parse(
            JSON.parse(new TextDecoder().decode(bytes)),
          ),
        };
      }),
    );
    if (alive.current) {
      setProjects(readable);
      setRoot(key);
      setRecovery("");
      setConfirmation("");
    }
  }

  useEffect(() => {
    alive.current = true;
    void (async () => {
      try {
        const response = await sync(uid);
        const manifest = response.vault
          ? encryptedVaultSchema.parse(response.vault)
          : null;
        const encrypted = (response.records ?? []).map((record) =>
          encryptedProjectRecordSchema.parse(record),
        );
        if (!alive.current) {
          return;
        }
        setVault(manifest);
        setRecords(encrypted);
        if (manifest) {
          const device = await rememberedKey(uid).catch(() => undefined);
          if (device?.vaultId === manifest.id && alive.current) {
            await reveal(device.key, manifest, encrypted);
          }
        }
      } catch {
        if (alive.current) {
          setError(
            "Could not load encrypted Projects. Reload to retry; no data has been changed.",
          );
        }
      } finally {
        if (alive.current) {
          setLoading(false);
        }
      }
    })();
    return () => {
      alive.current = false;
    };
    // A keyed instance is recreated for every account; do not retain keys across users.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  async function unlock() {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const key = await importRecoveryKey(recovery);
      if (!vault) {
        if (!recovery || confirmation !== recovery.slice(-6)) {
          throw new Error(
            "Confirm the last six characters from your saved recovery key.",
          );
        }
        const manifest = await createVault(key, uid);
        await sync(uid, "POST", manifest);
        if (!alive.current) {
          return;
        }
        setVault(manifest);
        setRecords([]);
        await reveal(key, manifest, []);
        if (remember) {
          await rememberKey(uid, manifest.id, key);
        }
      } else {
        await reveal(key, vault, records);
        if (remember) {
          await rememberKey(uid, vault.id, key);
        }
      }
      heading.current?.focus();
    } catch {
      setError(
        root
          ? "Unlocked, but this browser could not remember the key."
          : "Could not unlock or set up encrypted sync. Check your saved recovery key and connection, then reload before retrying setup.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!root || !vault) {
      return;
    }
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const details = privateProjectDetailsSchema.parse(draft);
      const id = selected?.id ?? globalThis.crypto.randomUUID();
      const revision = (selected?.revision ?? 0) + 1;
      const content = await encryptContent(
        new TextEncoder().encode(JSON.stringify(details)),
        await projectKey(root, uid, id),
        {
          projectId: id,
          recordId: id,
          revision,
          kind: "project",
        },
      );
      const record = encryptedProjectRecordSchema.parse({
        id,
        vaultId: vault.id,
        revision,
        content,
      });
      await sync(uid, "PUT", record);
      if (!alive.current) {
        return;
      }
      setProjects((current) => [
        { record, details },
        ...current.filter((item) => item.record.id !== id),
      ]);
      setRecords((current) => [
        record,
        ...current.filter((item) => item.id !== id),
      ]);
      setSelected(record);
      setDraft(details);
      setStatus("Encrypted and synced.");
    } catch (failure) {
      setError(
        failure instanceof Error && !("issues" in failure)
          ? failure.message
          : "Check the Project title and field lengths. Your changes have not been saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeSelected() {
    if (!selected) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await sync(uid, "DELETE", {
        id: selected.id,
        vaultId: selected.vaultId,
        revision: selected.revision,
      });
      setProjects((current) =>
        current.filter((item) => item.record.id !== selected.id),
      );
      setRecords((current) =>
        current.filter((item) => item.id !== selected.id),
      );
      setSelected(null);
      setDraft(blank);
      setStatus("Encrypted Project deleted.");
      setDeleting(false);
    } catch {
      setError(
        "Could not delete this Project. Reload the latest version before trying again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const selectedDetails =
    projects.find((item) => item.record.id === selected?.id)?.details ?? blank;
  const dirty = JSON.stringify(draft) !== JSON.stringify(selectedDetails);
  useEffect(() => {
    if (!dirty) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const protectNavigation = (event: MouseEvent) => {
      const target =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (target) {
        event.preventDefault();
        event.stopPropagation();
        setError("Save or discard your changes before leaving this page.");
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", protectNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", protectNavigation, true);
    };
  }, [dirty]);

  async function lock() {
    if (dirty) {
      setError("Save or discard your changes before locking.");
      return;
    }
    // Preserve the encrypted records in memory, but release every plaintext/key reference.
    setRoot(null);
    setProjects([]);
    setDraft(blank);
    setSelected(null);
    setRecovery("");
    setStatus("");
    setConfirmation("");
    await forgetKey(uid).catch(() =>
      setError(
        "Locked for this visit, but this browser could not forget its remembered key. Clear site data on this device.",
      ),
    );
    const response = await sync(uid).catch(() => null);
    if (response && alive.current) {
      setRecords(
        response.records.map((record) =>
          encryptedProjectRecordSchema.parse(record),
        ),
      );
    }
  }

  return (
    <section
      className={`${styles["page"]} sensitive-data ph-no-capture`}
      data-private="true"
    >
      <header className={styles["header"]}>
        <div>
          <p className={styles["eyebrow"]}>Private Projects</p>
          <h1 ref={heading} tabIndex={-1}>
            Keep the details yours.
          </h1>
          <p>
            Titles, notes, and links are encrypted on this device before they
            sync. Buffalo Projects cannot decrypt them.
          </p>
        </div>
        {root ? (
          <Button
            variant="secondary"
            onClick={() => void lock()}
            disabled={busy}
          >
            Lock & forget device
          </Button>
        ) : null}
      </header>
      {loading ? (
        <RocketLoader message="Loading encrypted Projects" />
      ) : !root ? (
        <div className={styles["unlock"]}>
          <h2>{vault ? "Unlock your Projects" : "Save your recovery key"}</h2>
          <p>
            {vault
              ? "Use your recovery key on this device. It is never sent to Buffalo Projects."
              : "This key restores your Projects on another device. Save it in a password manager or somewhere private. If you lose every trusted device and this key, we cannot recover your Projects."}
          </p>
          {!vault && !recovery ? (
            <Button
              disabled={busy || !!error}
              onClick={() => {
                setRecovery(createRecoveryKey());
              }}
            >
              Create recovery key
            </Button>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void unlock();
              }}
            >
              <label>
                Recovery key
                <Input
                  type="password"
                  value={recovery}
                  readOnly={!vault}
                  onChange={(event) => setRecovery(event.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  data-private="true"
                />
              </label>
              {!vault ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      const blob = new Blob(
                        [
                          `Buffalo Projects recovery key\n\n${recovery}\n\nKeep this private. Buffalo Projects cannot reset it.\n`,
                        ],
                        { type: "text/plain" },
                      );
                      const href = URL.createObjectURL(blob);
                      const link = document.createElement("a");
                      link.href = href;
                      link.download = "buffalo-projects-recovery-key.txt";
                      link.click();
                      setTimeout(() => URL.revokeObjectURL(href), 1000);
                    }}
                  >
                    Download recovery key
                  </Button>
                  <label>
                    Last six characters of your saved key
                    <Input
                      value={confirmation}
                      onChange={(event) => setConfirmation(event.target.value)}
                      autoComplete="off"
                      maxLength={6}
                      spellCheck={false}
                    />
                  </label>
                </>
              ) : null}
              <label className={styles["checkbox"]}>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />
                Remember the key on this trusted device
              </label>
              <Button
                type="submit"
                disabled={
                  busy ||
                  !recovery ||
                  (!vault && confirmation !== recovery.slice(-6))
                }
              >
                {busy
                  ? "Unlocking…"
                  : vault
                    ? "Unlock Projects"
                    : "Enable encrypted sync"}
              </Button>
            </form>
          )}
        </div>
      ) : (
        <div className={styles["content"]}>
          <nav aria-label="Encrypted Projects" className={styles["list"]}>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                if (dirty) {
                  setError("Save or discard your changes first.");
                  return;
                }
                setSelected(null);
                setDraft(blank);
                setStatus("");
              }}
            >
              New private Project
            </Button>
            {projects.map((item) => (
              <button
                key={item.record.id}
                className={styles["projectButton"]}
                disabled={busy}
                aria-current={
                  selected?.id === item.record.id ? "true" : undefined
                }
                onClick={() => {
                  if (dirty) {
                    setError("Save or discard your changes first.");
                    return;
                  }
                  setSelected(item.record);
                  setDraft(item.details);
                  setStatus("");
                }}
              >
                {item.details.title}
              </button>
            ))}
          </nav>
          <form
            className={styles["editor"]}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <h2>{selected ? "Your Project" : "Bring your Project"}</h2>
            <label>
              Project name
              <Input
                required
                maxLength={200}
                value={draft.title}
                disabled={busy}
                autoComplete="off"
                onChange={(event) =>
                  setDraft({ ...draft, title: event.target.value })
                }
              />
            </label>
            <label>
              Private notes
              <Textarea
                rows={7}
                maxLength={50_000}
                value={draft.description}
                disabled={busy}
                onChange={(event) =>
                  setDraft({ ...draft, description: event.target.value })
                }
              />
            </label>
            <label>
              Private links
              <Textarea
                rows={3}
                maxLength={10_000}
                value={draft.links}
                disabled={busy}
                onChange={(event) =>
                  setDraft({ ...draft, links: event.target.value })
                }
              />
            </label>
            <p className={styles["hint"]}>
              Links stay encrypted; we do not fetch or analyze them. Nothing
              here is published.
            </p>
            <Button type="submit" disabled={busy || !draft.title.trim()}>
              {busy ? "Encrypting and syncing…" : "Save private Project"}
            </Button>
            {dirty ? (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setDraft(selectedDetails);
                  setError("");
                }}
              >
                Discard unsaved changes
              </Button>
            ) : null}
            {selected && !dirty ? (
              deleting ? (
                <div>
                  <p>
                    Delete this encrypted Project from synced storage? This
                    cannot be undone.
                  </p>
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => void removeSelected()}
                  >
                    Delete permanently
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => setDeleting(false)}
                  >
                    Cancel deletion
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setDeleting(true)}
                >
                  Delete private Project
                </Button>
              )
            ) : null}
          </form>
        </div>
      )}
      {error ? (
        <p role="alert" className={styles["error"]}>
          {error}
        </p>
      ) : null}
      <p role="status" aria-live="polite">
        {status}
      </p>
      <footer className={styles["footnote"]}>
        This encrypted collection is separate from existing Projects. Existing
        records have not been migrated. File uploads, invitations, and
        publishing are not available here yet.
      </footer>
    </section>
  );
}

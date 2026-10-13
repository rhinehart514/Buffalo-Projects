"use client";
import { useCallback, useEffect, useState } from "react";

import { organizationRequest } from "./organizationRequest";
import styles from "./OrganizationWorkspace.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { emitManagedResourcesChanged } from "@/components/workspace/ManagedResources";
import type {
  OrganizationGrantV1,
  OrganizationRecordV1,
} from "@/organizations/contracts";
import { useAuthStore } from "@/stores/authStore";
export type TeamMember = OrganizationGrantV1 & {
  name: string;
  email: string | null;
};
type Invitation = {
  id: string;
  invitedAddress: string;
  intendedRole: string;
  state: string;
  expiresAt: string;
};
type Team = {
  organization: OrganizationRecordV1;
  members: TeamMember[];
  invitations: Invitation[];
  canManage: boolean;
};
export const roleName = (role: string) =>
  role === "steward" ? "Editor" : role === "owner" ? "Owner" : "Viewer";
export function OrganizationTeam({
  id,
  onChanged,
}: {
  id: string;
  onChanged: (record: OrganizationRecordV1) => void;
}) {
  const uid = useAuthStore((s) => s.user?.uid);
  const [team, setTeam] = useState<Team | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("steward");
  const [link, setLink] = useState("");
  const [message, setMessage] = useState("");
  const [confirmation, setConfirmation] = useState<{
    member: TeamMember;
    action: "remove" | "change-role";
    role?: string;
  } | null>(null);
  const load = useCallback(async () => {
    try {
      const result = await organizationRequest<Team>(id, "team");
      setTeam(result);
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t load your team.");
      return null;
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  async function change(command: object) {
    if (!team) {
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    setLink("");
    try {
      const result = await organizationRequest<{
        invitation?: Invitation;
        token?: string;
        emailDelivery?: "sent" | "failed" | "not_configured";
      }>(id, "team", {
        ...command,
        expectedRevision: team.organization.revision,
      });
      if (result.invitation && result.token) {
        const url = new URL(
          `/manage/organizations/${encodeURIComponent(id)}/invitation`,
          window.location.origin,
        );
        url.searchParams.set("invitation", result.invitation.id);
        url.hash = result.token;
        setLink(url.href);
        setEmail("");
        setMessage(
          result.emailDelivery === "sent"
            ? `Invite emailed to ${result.invitation.invitedAddress}`
            : "Couldn’t email it — copy the link below",
        );
      } else {
        setMessage("Team updated.");
      }
      setConfirmation(null);
      const updated = await load();
      if (updated) {
        onChanged(updated.organization);
        const previousRole = team.members.find(
          (member) => member.subjectId === uid,
        )?.role;
        const nextRole = updated.members.find(
          (member) => member.subjectId === uid,
        )?.role;
        if (previousRole !== nextRole) {
          window.location.reload();
        }
      }
      emitManagedResourcesChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t update your team.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles["section"]} aria-labelledby="team-title">
      <div className={styles["heading"]}>
        <div>
          <h2 id="team-title">Your team</h2>
          <p className={styles["muted"]}>
            Each person signs in with their own account. Owners manage access;
            editors maintain and publish offerings; viewers can read.
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            setError("");
            void load().then((t) => {
              if (t) {
                onChanged(t.organization);
              }
            });
          }}
        >
          Reload team
        </Button>
      </div>
      {error && (
        <p role="alert" className={`${styles["notice"]} ${styles["error"]}`}>
          {error}
        </p>
      )}
      {message && (
        <p role="status" className={styles["notice"]}>
          {message}
        </p>
      )}
      {link && (
        <div className={styles["form"]}>
          <label>
            Invitation link
            <Input readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
          <Button
            variant="secondary"
            onClick={() =>
              void navigator.clipboard.writeText(link).then(
                () => setMessage("Invitation link copied."),
                () => setError("Select and copy the link above."),
              )
            }
          >
            Copy invitation link
          </Button>
          <p className={styles["muted"]}>
            Expires in seven days. Only the invited email can accept it.
          </p>
        </div>
      )}
      {!team && !error && <p role="status">Loading your team…</p>}
      {team?.canManage && (
        <form
          className={styles["form"]}
          onSubmit={(e) => {
            e.preventDefault();
            void change({ action: "invite", email, role });
          }}
        >
          <h3>Invite a colleague</h3>
          <label>
            Email
            <Input
              type="email"
              autoComplete="email"
              required
              maxLength={320}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Access
            <select
              className={styles["select"]}
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="steward">Editor — maintain and publish</option>
              <option value="viewer">Viewer — read only</option>
              <option value="owner">Owner — publish and manage access</option>
            </select>
          </label>
          <div>
            <Button type="submit" disabled={busy || !email.trim()}>
              {busy ? "Sending invitation…" : "Send invitation"}
            </Button>
          </div>
        </form>
      )}
      {confirmation && (
        <div
          className={styles["notice"]}
          role="group"
          aria-label="Confirm access change"
        >
          <h3>
            {confirmation.action === "remove"
              ? `Remove ${confirmation.member.name}?`
              : `Change ${confirmation.member.name} to ${roleName(confirmation.role ?? "").toLowerCase()} access?`}
          </h3>
          <p>
            This changes their access to this organization immediately. Their
            past work stays with the organization.
          </p>
          <div className={styles["actions"]}>
            <Button
              disabled={busy}
              onClick={() =>
                void change({
                  action: confirmation.action,
                  grantId: confirmation.member.id,
                  ...(confirmation.role ? { role: confirmation.role } : {}),
                })
              }
            >
              Confirm change
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => setConfirmation(null)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
      <ul className={styles["list"]}>
        {team?.members.map((member) => (
          <li className={styles["row"]} key={member.id}>
            <div>
              <h3>
                {member.name}
                {member.subjectId === uid ? " (you)" : ""}
              </h3>
              <p className={styles["muted"]}>{member.email}</p>
              <p className={styles["meta"]}>{roleName(member.role)}</p>
            </div>
            {team.canManage && (
              <div className={styles["actions"]}>
                <select
                  aria-label={`Access for ${member.name}`}
                  className={styles["select"]}
                  value={member.role}
                  disabled={busy}
                  onChange={(e) =>
                    setConfirmation({
                      member,
                      action: "change-role",
                      role: e.target.value,
                    })
                  }
                >
                  <option value="owner">Owner</option>
                  <option value="steward">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setConfirmation({ member, action: "remove" })}
                >
                  Remove
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {team?.invitations.length ? (
        <section className={styles["section"]}>
          <h3 className="mt-8">Invitations</h3>
          <p className={styles["muted"]}>
            Resending creates a new link and cancels the old one.
          </p>
          <ul>
            {team.invitations.map((invitation) => (
              <li className={styles["row"]} key={invitation.id}>
                <div>
                  <h3>{invitation.invitedAddress}</h3>
                  <p className={styles["muted"]}>
                    {roleName(invitation.intendedRole)} · {invitation.state} ·
                    Expires{" "}
                    {new Date(invitation.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                {team.canManage && invitation.state === "pending" && (
                  <div className={styles["actions"]}>
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        void change({
                          action: "resend-invitation",
                          invitationId: invitation.id,
                        })
                      }
                    >
                      Resend email
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={busy}
                      onClick={() =>
                        void change({
                          action: "revoke-invitation",
                          invitationId: invitation.id,
                        })
                      }
                    >
                      Cancel invitation
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </section>
  );
}

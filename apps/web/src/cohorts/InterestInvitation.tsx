"use client";

import { useEffect, useState } from "react";

import type { MyCohort } from "./CohortConnections";
import { CohortChoice } from "./CohortWorkPanel";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { clientRequest } from "@/lib/http/clientRequest";
import { cohortInvitationHref } from "@/lib/managedResourceRoutes";

/** Placement is an invitation to one group; interest never becomes membership implicitly. */
export function InterestInvitation({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [groups, setGroups] = useState<MyCohort[]>([]);
  const [selected, setSelected] = useState("");
  const [href, setHref] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (!open) {
      return;
    }
    void clientRequest<{ data: MyCohort[] }>("/api/manage/cohorts")
      .then((result) =>
        setGroups(
          result.data.filter(
            (item) =>
              item.role === "convener" && item.cohort.lifecycle !== "closed",
          ),
        ),
      )
      .catch((error: Error) => setNotice(error.message));
  }, [open]);
  async function invite() {
    setPending(true);
    setNotice(null);
    setHref(null);
    try {
      const result = await clientRequest<{
        data: { cohort: { revision: number } };
      }>(`/api/manage/cohorts/${selected}`);
      const issued = await clientRequest<{
        data: { invitation: { id: string }; token: string };
      }>(`/api/manage/cohorts/${selected}/invitations`, {
        method: "POST",
        body: JSON.stringify({
          schemaVersion: 1,
          expectedRevision: result.data.cohort.revision,
          invitedAddress: email,
          intendedRole: "participant",
          expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
          requestId: globalThis.crypto.randomUUID(),
        }),
      });
      setHref(
        new URL(
          cohortInvitationHref(
            selected,
            issued.data.invitation.id,
            issued.data.token,
          ),
          window.location.origin,
        ).href,
      );
      setNotice(
        "Invitation created. Share this link with the named person; no email has been sent.",
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to invite.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="min-w-64 max-w-sm">
      <Button variant="secondary" size="sm" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Place in a cohort"}
      </Button>
      {open ? (
        <div className="mt-3 grid gap-3">
          <CohortChoice
            label="Group to invite into"
            value={selected}
            onChange={setSelected}
            items={{
              "": "Choose a cohort",
              ...Object.fromEntries(
                groups.map(({ cohort }) => [cohort.id, cohort.name]),
              ),
            }}
          />
          {!groups.length ? (
            <a className="underline" href="/manage/cohorts?create=1">
              Create another group
            </a>
          ) : null}
          <Button
            disabled={!selected}
            status={pending ? "pending" : undefined}
            onClick={() => void invite()}
          >
            Create invitation
          </Button>
          {notice ? <Alert>{notice}</Alert> : null}
          {href ? (
            <>
              <Input
                aria-label="Private invitation link"
                readOnly
                value={href}
              />
              <Button
                variant="secondary"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(href)
                    .then(() => setNotice("Invitation link copied."))
                    .catch(() => setNotice("Select and copy the link above."));
                }}
              >
                Copy invitation link
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { AdminFrame } from "./components/AdminFrame";
import { tabFromParam } from "./sections";
import { CohortsTab } from "./tabs/CohortsTab";
import type { BuilderItem } from "./types";

import { PageHead } from "@/components/patterns/PageHead";
import { say } from "@/components/patterns/Say/say";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { getIdToken } from "@/lib/http/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

// One tab shows at a time; the rest load when an operator opens them.
const AccessBoundariesTab = dynamic(() =>
  import("./tabs/AccessBoundariesTab").then((mod) => mod.AccessBoundariesTab),
);
const ClicksTab = dynamic(() =>
  import("./tabs/ClicksTab").then((mod) => mod.ClicksTab),
);
const DemandTab = dynamic(() =>
  import("./tabs/DemandTab").then((mod) => mod.DemandTab),
);
const DiscoveryOrgsTab = dynamic(() =>
  import("./tabs/DiscoveryOrgsTab").then((mod) => mod.DiscoveryOrgsTab),
);
const EmployerReadsTab = dynamic(() =>
  import("./tabs/EmployerReadsTab").then((mod) => mod.EmployerReadsTab),
);
const EventsTab = dynamic(() =>
  import("./tabs/EventsTab").then((mod) => mod.EventsTab),
);
const JobReportsTab = dynamic(() =>
  import("./tabs/JobReportsTab").then((mod) => mod.JobReportsTab),
);
const LogsTab = dynamic(() =>
  import("./tabs/LogsTab").then((mod) => mod.LogsTab),
);
const OrganizationClaimsTab = dynamic(() =>
  import("./tabs/OrganizationClaimsTab").then(
    (mod) => mod.OrganizationClaimsTab,
  ),
);
const UsersTab = dynamic(() =>
  import("./tabs/UsersTab").then((mod) => mod.UsersTab),
);
const VouchesTab = dynamic(() =>
  import("./tabs/VouchesTab").then((mod) => mod.VouchesTab),
);
const OverviewTab = dynamic(() =>
  import("./tabs/OverviewTab").then((mod) => mod.OverviewTab),
);
const AdminWaitlist = dynamic(() =>
  import("@/waitlist/ui/AdminWaitlist").then((mod) => mod.AdminWaitlist),
);

interface DestructiveAction {
  title: string;
  description: string;
  confirmLabel: string;
  destructive: boolean;
  run: () => Promise<void> | void;
}

export function AdminDashboard() {
  const uid = useAuthStore((state) => state.user?.uid);
  // The open section lives in the address (`?tab=`), so it can be linked.
  const tab = tabFromParam(useSearchParams().get("tab"));
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  // Pending destructive action — only routes through ConfirmDialog.
  const [pendingDestructive, setPendingDestructive] =
    useState<DestructiveAction | null>(null);
  const [destructiveLoading, setDestructiveLoading] = useState(false);

  const [builders, setBuilders] = useState<BuilderItem[]>([]);
  const [buildersLoading, setBuildersLoading] = useState(false);
  const [buildersError, setBuildersError] = useState<string | null>(null);
  const [buildersSkipped, setBuildersSkipped] = useState(0);

  useEffect(() => {
    if (!uid) {
      setIsAdmin(false);
      return;
    }
    const checkAdmin = async () => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          setIsAdmin(false);
          return;
        }
        const res = await fetch("/api/admin/verify", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { isAdmin: boolean };
          setIsAdmin(data.isAdmin);
        } else {
          setIsAdmin(false);
        }
      } catch (_err) {
        setIsAdmin(false);
      }
    };
    void checkAdmin();
  }, [uid]);

  const reloadBuilders = useCallback(async () => {
    if (!uid) {
      return;
    }
    setBuildersLoading(true);
    setBuildersError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setBuildersError("Your session expired. Sign in again to load users.");
        return;
      }
      const res = await fetch("/api/admin/builders", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as BuilderItem[];
        setBuilders(data);
        setBuildersSkipped(Number(res.headers.get("x-skipped-records") ?? 0));
      } else {
        setBuildersError("Could not load builder access records.");
      }
    } catch (err) {
      logger.error("Failed to load admin/builders:", err);
      setBuildersError("Could not load builder access records.");
    } finally {
      setBuildersLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    if ((tab !== "users" && tab !== "access") || !uid) {
      return;
    }
    void reloadBuilders();
  }, [tab, uid, reloadBuilders]);

  const onConfirmDestructive = async () => {
    if (!pendingDestructive) {
      return;
    }
    setDestructiveLoading(true);
    try {
      await pendingDestructive.run();
    } finally {
      setDestructiveLoading(false);
      setPendingDestructive(null);
    }
  };

  const suspendBuilder = useCallback(async (builder: BuilderItem) => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }
      const isSuspended = builder.status === "suspended";
      const res = await fetch(`/api/admin/builders/${builder.uid}/suspend`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ suspend: !isSuspended }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const nextStatus = isSuspended ? "active" : "suspended";
      setBuilders((prev) =>
        prev.map((b) =>
          b.uid === builder.uid ? { ...b, status: nextStatus } : b,
        ),
      );
      say({
        look: "toast",
        tone: "done",
        text: isSuspended
          ? `${builder.name} reinstated`
          : `${builder.name} suspended`,
        irreversible: true,
      });
    } catch (err) {
      logger.error("Failed to suspend builder:", err);
      say({
        look: "toast",
        tone: "failed",
        text: "Something went wrong. Please try again.",
        irreversible: true,
      });
    }
  }, []);

  const deleteBuilder = useCallback(async (builder: BuilderItem) => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }
      const res = await fetch(`/api/admin/builders/${builder.uid}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      setBuilders((prev) =>
        prev.map((b) =>
          b.uid === builder.uid ? { ...b, status: "deleted" } : b,
        ),
      );
      say({
        look: "toast",
        tone: "done",
        text: `${builder.name} deleted`,
        irreversible: true,
      });
    } catch (err) {
      logger.error("Failed to delete builder:", err);
      say({
        look: "toast",
        tone: "failed",
        text: "Something went wrong. Please try again.",
        irreversible: true,
      });
    }
  }, []);

  if (isAdmin === null) {
    return (
      <div
        className="px-(--page-gutter) pt-(--page-top) text-ink"
        role="status"
        aria-busy="true"
      >
        <p className="text-body text-ink-2">Checking access…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="px-(--page-gutter) pt-(--page-top) text-ink" role="alert">
        <PageHead
          title="Access denied"
          summary="This page is restricted to program operators."
        />
      </div>
    );
  }

  return (
    <AdminFrame current={tab}>
      <div id={`admin-panel-${tab}`} className="grid min-w-0 gap-10">
        {tab === "overview" && <OverviewTab />}

        {tab === "users" && (
          <UsersTab
            builders={builders}
            buildersLoading={buildersLoading}
            buildersError={buildersError}
            buildersSkipped={buildersSkipped}
            onRetry={() => void reloadBuilders()}
            onSuspendBuilder={(b) => {
              const isSuspended = b.status === "suspended";
              setPendingDestructive({
                title: isSuspended
                  ? `Reinstate ${b.name}?`
                  : `Suspend ${b.name}?`,
                description: isSuspended
                  ? "They will be able to sign in again."
                  : "They will not be able to sign in until you reinstate their account.",
                confirmLabel: isSuspended ? "Reinstate" : "Suspend",
                destructive: !isSuspended,
                run: () => suspendBuilder(b),
              });
            }}
            onDeleteBuilder={(b) =>
              setPendingDestructive({
                title: `Delete ${b.name}?`,
                description:
                  "This permanently removes the builder profile and all linked content.",
                confirmLabel: "Delete builder",
                destructive: true,
                run: () => deleteBuilder(b),
              })
            }
          />
        )}

        {tab === "access" && (
          <AccessBoundariesTab
            builders={builders}
            buildersLoading={buildersLoading}
            buildersError={buildersError}
            buildersSkipped={buildersSkipped}
            onRetry={() => void reloadBuilders()}
          />
        )}

        {tab === "stewardship" && <OrganizationClaimsTab />}

        {tab === "vouches" && <VouchesTab />}

        {tab === "cohort" && <CohortsTab />}

        {tab === "discovery" && <DiscoveryOrgsTab />}

        {tab === "events" && <EventsTab />}

        {tab === "demand" && <DemandTab />}
        {tab === "clicks" && <ClicksTab />}
        {tab === "employer-reads" && <EmployerReadsTab />}

        {tab === "job-reports" && <JobReportsTab />}

        {tab === "logs" && <LogsTab />}

        {tab === "waitlist" && <AdminWaitlist />}
      </div>

      <ConfirmDialog
        open={pendingDestructive !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDestructive(null);
          }
        }}
        title={pendingDestructive?.title ?? ""}
        description={pendingDestructive?.description}
        confirmLabel={pendingDestructive?.confirmLabel}
        destructive={pendingDestructive?.destructive}
        loading={destructiveLoading}
        onConfirm={() => void onConfirmDestructive()}
      />
    </AdminFrame>
  );
}

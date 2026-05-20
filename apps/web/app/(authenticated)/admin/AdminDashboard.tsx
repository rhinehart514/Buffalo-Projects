"use client";

import { AnimatePresence, m } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { AccessBoundariesTab } from "./tabs/AccessBoundariesTab";
import { CronsTab } from "./tabs/CronsTab";
import { LogsTab } from "./tabs/LogsTab";
import { UsersTab } from "./tabs/UsersTab";
import { VouchesTab } from "./tabs/VouchesTab";
import type { BuilderItem, Tab } from "./types";

import { PageShell } from "@/components/page-shell";
import { ConfirmDialog } from "@/components/ui-next";
import { slideUp, smoothTransition } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

interface DestructiveAction {
  title: string;
  description: string;
  confirmLabel: string;
  destructive: boolean;
  run: () => Promise<void> | void;
}

const TABS: { key: Tab; label: string }[] = [
  { key: "users", label: "Users" },
  { key: "access", label: "Access" },
  { key: "vouches", label: "Vouches" },
  { key: "logs", label: "Logs" },
  { key: "crons", label: "Crons" },
];

export function AdminDashboard() {
  const { user } = useAuthStore();
  const [tab, setTab] = useState<Tab>("users");
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  // Pending destructive action — only routes through ConfirmDialog.
  const [pendingDestructive, setPendingDestructive] =
    useState<DestructiveAction | null>(null);
  const [destructiveLoading, setDestructiveLoading] = useState(false);

  const [builders, setBuilders] = useState<BuilderItem[]>([]);
  const [buildersLoading, setBuildersLoading] = useState(false);

  // Verify admin access
  useEffect(() => {
    if (!user) {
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
  }, [user]);

  // Load builders when admin views account or access boundaries.
  const reloadBuilders = useCallback(async () => {
    if (!user) {
      return;
    }
    setBuildersLoading(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }
      const res = await fetch("/api/admin/builders", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as BuilderItem[];
        setBuilders(data);
      }
    } catch (err) {
      logger.error("Failed to load admin/builders:", err);
    } finally {
      setBuildersLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if ((tab !== "users" && tab !== "access") || !user) {
      return;
    }
    void reloadBuilders();
  }, [tab, user, reloadBuilders]);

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

  // ─── Builder destructive handlers ──────────────────────────────────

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
      toast.success(
        isSuspended
          ? `${builder.name} reinstated`
          : `${builder.name} suspended`,
      );
    } catch (err) {
      logger.error("Failed to suspend builder:", err);
      toast.error("Something went wrong. Please try again.");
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
      toast.success(`${builder.name} deleted`);
    } catch (err) {
      logger.error("Failed to delete builder:", err);
      toast.error("Something went wrong. Please try again.");
    }
  }, []);

  if (isAdmin === null) {
    return (
      <div className="flex items-center justify-center px-6 py-32 text-foreground">
        <p className="text-sm text-foreground-secondary">Checking access...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center px-6 py-32 text-foreground">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Access denied</h1>
          <p className="mt-3 text-sm text-foreground-secondary">
            This page is restricted to program operators.
          </p>
        </div>
      </div>
    );
  }

  return (
    <PageShell
      title="Admin"
      subtitle={
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            className="inline-block h-2 w-2 rounded-full bg-success"
          />
          <span>Platform operational</span>
        </span>
      }
      maxWidth="6xl"
    >
      {/* Tab strip */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex flex-wrap gap-2 rounded-2xl border border-glass-border bg-background p-1.5"
      >
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={cn(
                "min-h-[40px] rounded-xl px-4 py-2 text-sm font-medium transition-colors",
                active
                  ? "border border-primary/40 bg-primary/10 text-foreground"
                  : "text-foreground-secondary hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <m.div
          key={tab}
          variants={slideUp}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={smoothTransition}
          className="mt-6"
        >
          {tab === "users" && (
            <UsersTab
              builders={builders}
              buildersLoading={buildersLoading}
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
            />
          )}

          {tab === "vouches" && <VouchesTab />}

          {tab === "logs" && <LogsTab />}

          {tab === "crons" && <CronsTab />}
        </m.div>
      </AnimatePresence>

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
    </PageShell>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  AdminStatus,
  AdminToolbar,
  formatTimestamp,
} from "../components/AdminAtoms";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { FilterToggleGroup } from "@/components/ui/Filter";
import { Tag } from "@/components/ui/Tag";
import { Toggle } from "@/components/ui/toggle";
import { Eye, EyeOff } from "@/icons";
import { getIdToken } from "@/lib/http/getIdToken";
import { cn } from "@/lib/utils";
import { logger } from "@/utils/logger";

interface AdminVouch {
  id: string;
  builderId: string | null;
  builderHandle: string | null;
  authorName: string | null;
  authorRole: string | null;
  text: string | null;
  visible: boolean;
  createdAt: string | null;
}

type VouchFilter = "all" | "visible" | "hidden";

export function VouchesTab() {
  const [vouches, setVouches] = useState<AdminVouch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<VouchFilter>("all");
  const [pending, setPending] = useState<Set<string>>(() => new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        return;
      }
      const res = await fetch("/api/admin/vouches", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        ok: boolean;
        data?: { vouches: AdminVouch[] };
      };
      setVouches(json.data?.vouches ?? []);
    } catch (err) {
      logger.error("Failed to load admin/vouches:", err);
      setError("Failed to load vouches");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleVisibility = async (vouch: AdminVouch) => {
    const nextVisible = !vouch.visible;
    setVouches((prev) =>
      prev.map((v) => (v.id === vouch.id ? { ...v, visible: nextVisible } : v)),
    );
    setPending((prev) => new Set(prev).add(vouch.id));
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error("Not authenticated");
      }
      const res = await fetch(`/api/admin/vouches/${vouch.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ visible: nextVisible }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      say({
        look: "toast",
        tone: "done",
        text: nextVisible ? "Vouch shown" : "Vouch hidden",
        irreversible: true,
      });
    } catch (err) {
      logger.error("Failed to update vouch visibility:", err);
      setVouches((prev) =>
        prev.map((v) =>
          v.id === vouch.id ? { ...v, visible: vouch.visible } : v,
        ),
      );
      say({
        look: "toast",
        tone: "failed",
        text: "Something went wrong. Please try again.",
        irreversible: true,
      });
    } finally {
      setPending((prev) => {
        const next = new Set(prev);
        next.delete(vouch.id);
        return next;
      });
    }
  };

  const filtered = useMemo(() => {
    if (filter === "visible") {
      return vouches.filter((v) => v.visible);
    }
    if (filter === "hidden") {
      return vouches.filter((v) => !v.visible);
    }
    return vouches;
  }, [vouches, filter]);

  return (
    <div
      className="grid min-w-0 gap-2 font-sans"
      aria-busy={loading || undefined}
    >
      <AdminToolbar
        controls={
          <FilterToggleGroup value={filter} onValueChange={setFilter}>
            {(["all", "visible", "hidden"] as const).map((f) => (
              <Toggle
                variant="filter"
                key={f}
                value={f}
                type="button"
                size="sm"
                className="capitalize"
              >
                {f}
              </Toggle>
            ))}
          </FilterToggleGroup>
        }
      >
        {loading ? "" : `${filtered.length} of ${vouches.length} vouches`}
      </AdminToolbar>

      {loading ? (
        <AdminStatus kind="loading">Loading vouches…</AdminStatus>
      ) : error ? (
        <AdminStatus kind="error" onRetry={() => void load()}>
          {error}
        </AdminStatus>
      ) : filtered.length === 0 ? (
        <AdminStatus kind="empty">No vouches match this filter.</AdminStatus>
      ) : (
        <ul className="border-t border-line">
          {filtered.map((v) => {
            const isPending = pending.has(v.id);
            return (
              <li
                key={v.id}
                className={cn(
                  "flex items-start gap-4 border-b border-line py-2",
                  !v.visible && "opacity-70",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-body font-medium text-ink">
                      {v.authorName ?? "Unknown"}
                    </span>
                    {v.authorRole && (
                      <span className="text-meta text-ink-2">
                        · {v.authorRole}
                      </span>
                    )}
                    {v.builderHandle && (
                      <Tag size="sm">for @{v.builderHandle}</Tag>
                    )}
                    {!v.visible && (
                      <Tag tone="muted" size="sm">
                        Hidden
                      </Tag>
                    )}
                    <span className="ml-auto text-meta text-ink-3">
                      {formatTimestamp(v.createdAt)}
                    </span>
                  </div>
                  {v.text && (
                    <p className="mt-0.5 line-clamp-2 text-body text-ink-2">
                      {v.text}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  aria-label={v.visible ? "Hide vouch" : "Show vouch"}
                  title={v.visible ? "Hide vouch" : "Show vouch"}
                  disabled={isPending}
                  status={isPending ? "pending" : undefined}
                  onClick={() => void toggleVisibility(v)}
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-ink-2 hover:text-ink"
                >
                  {v.visible ? (
                    <Eye size={16} strokeWidth={1.5} />
                  ) : (
                    <EyeOff size={16} strokeWidth={1.5} />
                  )}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

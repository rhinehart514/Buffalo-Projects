"use client";

import { useCallback, useEffect, useState } from "react";

import {
  AdminStatus,
  AdminToolbar,
  formatTimestamp,
  relativeTime,
} from "../components/AdminAtoms";

import { FilterToggleGroup } from "@/components/ui/Filter";
import { StatusWord } from "@/components/ui/StatusWord";
import { Toggle } from "@/components/ui/toggle";
import { getIdToken } from "@/services/http/getIdToken";
import { logger } from "@/utils/logger";

interface AdminLog {
  id: string;
  category: string | null;
  level: string;
  message: string;
  createdAt: string | null;
}

type LogCategory = "auth" | "cron" | "webhook" | "error";

function levelTone(level: string): "failed" | "building" | "idle" {
  if (level === "error") {
    return "failed";
  }
  if (level === "warn" || level === "warning") {
    return "building";
  }
  return "idle";
}

export function LogsTab() {
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<LogCategory | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        return;
      }
      const url = category
        ? `/api/admin/logs?category=${category}`
        : "/api/admin/logs";
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        ok: boolean;
        data?: { logs: AdminLog[] };
      };
      setLogs(json.data?.logs ?? []);
    } catch (err) {
      logger.error("Failed to load admin/logs:", err);
      setError("Unable to load logs. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    void load();
  }, [load]);

  const categories: LogCategory[] = ["auth", "cron", "webhook", "error"];

  return (
    <div
      className="grid min-w-0 gap-2 font-sans"
      aria-busy={loading || undefined}
    >
      <AdminToolbar
        controls={
          <FilterToggleGroup
            value={category ?? "all"}
            onValueChange={(next) => setCategory(next === "all" ? null : next)}
          >
            <Toggle variant="filter" value="all" type="button" size="sm">
              All
            </Toggle>
            {categories.map((c) => (
              <Toggle
                variant="filter"
                key={c}
                value={c}
                type="button"
                size="sm"
                className="capitalize"
              >
                {c}
              </Toggle>
            ))}
          </FilterToggleGroup>
        }
      >
        {loading
          ? ""
          : logs[0]?.createdAt
            ? `${logs.length} entries, newest ${relativeTime(logs[0].createdAt)}`
            : `${logs.length} entries`}
      </AdminToolbar>

      {loading ? (
        <AdminStatus kind="loading">Loading activity…</AdminStatus>
      ) : error ? (
        <AdminStatus kind="error" onRetry={() => void load()}>
          {error}
        </AdminStatus>
      ) : logs.length === 0 ? (
        <AdminStatus kind="empty">
          {category
            ? `Nothing logged under ${category} yet.`
            : "Nothing logged yet. Sign-ins, scheduled runs and webhooks write here."}
        </AdminStatus>
      ) : (
        <ul className="border-t border-line">
          {logs.map((log) => {
            return (
              <li
                key={log.id}
                className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 border-b border-line py-2 text-body sm:grid-cols-[3.5rem_5rem_minmax(0,1fr)_auto]"
              >
                <span className="text-meta">
                  <StatusWord status={levelTone(log.level)}>
                    {log.level.charAt(0).toUpperCase() + log.level.slice(1)}
                  </StatusWord>
                </span>
                <span className="hidden text-meta text-ink-3 capitalize sm:block">
                  {log.category ?? ""}
                </span>
                <p className="min-w-0 truncate text-ink">{log.message}</p>
                <time
                  dateTime={log.createdAt ?? undefined}
                  className="shrink-0 text-meta whitespace-nowrap text-ink-3 tabular-nums"
                >
                  {relativeTime(log.createdAt)}
                  <span className="sr-only">
                    , {formatTimestamp(log.createdAt)}
                  </span>
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

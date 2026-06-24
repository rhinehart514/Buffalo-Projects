"use client";

import { Inbox } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { formatTimestamp } from "../components/AdminAtoms";

import {
  builderName,
  SKILL_LEVEL_LABEL,
  type IdentityMap,
  type MembershipWire,
  type ProposedGroup,
} from "./cohortTypes";

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Chip,
  Input,
  Select,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import { cn } from "@/lib/utils";
import { logger } from "@/utils/logger";

interface ApplicantsSectionProps {
  applicants: MembershipWire[];
  proposed: ProposedGroup[];
  identities: IdentityMap;
  loading: boolean;
  error: string | null;
  /** Called after a cohort is created + applicants confirmed, to refresh. */
  onCreated: () => void;
}

export function ApplicantsSection({
  applicants,
  proposed,
  identities,
  loading,
  error,
  onCreated,
}: ApplicantsSectionProps) {
  // Selected membership ids (applicants to confirm into the new cohort).
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Create-cohort form
  const [name, setName] = useState("");
  const [cadence, setCadence] = useState<"weekly" | "biweekly">("weekly");
  const [theme, setTheme] = useState("");
  const [targetSize, setTargetSize] = useState("6");
  const [submitting, setSubmitting] = useState(false);
  const [nameTouched, setNameTouched] = useState(false);

  // Map builderId → membershipId so "accept group" (which carries builderIds)
  // can resolve to the membership ids the confirm endpoint expects.
  const membershipByBuilder = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of applicants) {
      map.set(m.builderId, m.id);
    }
    return map;
  }, [applicants]);

  const toggle = (membershipId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(membershipId)) {
        next.delete(membershipId);
      } else {
        next.add(membershipId);
      }
      return next;
    });
  };

  const acceptGroup = (group: ProposedGroup) => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const builderId of group.memberIds) {
        const membershipId = membershipByBuilder.get(builderId);
        if (membershipId) {
          next.add(membershipId);
        }
      }
      return next;
    });
  };

  const nameError =
    nameTouched && name.trim().length === 0
      ? "Give the cohort a name."
      : undefined;

  const createAndConfirm = async () => {
    if (name.trim().length === 0) {
      setNameTouched(true);
      return;
    }
    setSubmitting(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        toast.error("Not authenticated");
        return;
      }
      const sizeNum = Number.parseInt(targetSize, 10);
      const createRes = await fetch("/api/admin/cohort", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          cadence,
          theme: theme.trim() || undefined,
          targetSize: Number.isFinite(sizeNum) ? sizeNum : undefined,
        }),
      });
      if (!createRes.ok) {
        throw new Error(`Create failed: HTTP ${createRes.status}`);
      }
      const createJson = (await createRes.json()) as {
        ok: boolean;
        data?: { id: string };
      };
      const cohortId = createJson.data?.id;
      if (!cohortId) {
        throw new Error("Create returned no cohort id");
      }

      const membershipIds = [...selected];
      if (membershipIds.length > 0) {
        const confirmRes = await fetch(
          `/api/admin/cohort/${cohortId}/confirm`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ membershipIds }),
          },
        );
        if (!confirmRes.ok) {
          throw new Error(`Confirm failed: HTTP ${confirmRes.status}`);
        }
      }

      toast.success(
        membershipIds.length > 0
          ? `Cohort created. ${membershipIds.length} confirmed.`
          : "Cohort created.",
      );
      setName("");
      setTheme("");
      setTargetSize("6");
      setCadence("weekly");
      setSelected(new Set());
      setNameTouched(false);
      onCreated();
    } catch (err) {
      logger.error("Failed to create + confirm cohort:", err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Create-cohort form */}
      <Card variant="default" padding="md" radius="lg">
        <CardHeader>
          <CardTitle>Form a cohort</CardTitle>
        </CardHeader>
        <CardContent className="gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Name"
              placeholder="Buffalo · Fall 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setNameTouched(true)}
              error={nameError}
              required
            />
            <Select
              label="Cadence"
              value={cadence}
              onChange={(e) =>
                setCadence(e.target.value as "weekly" | "biweekly")
              }
            >
              <option value="weekly">Weekly</option>
              <option value="biweekly">Biweekly</option>
            </Select>
            <Input
              label="Theme (optional)"
              placeholder="Artifact-agnostic by default"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            />
            <Input
              label="Target size"
              type="number"
              min={1}
              max={12}
              value={targetSize}
              onChange={(e) => setTargetSize(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-foreground-secondary">
              {selected.size === 0
                ? "No applicants selected. You can create an empty cohort and confirm members later."
                : `${selected.size} applicant${selected.size === 1 ? "" : "s"} selected to confirm.`}
            </p>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={submitting}
              onClick={() => void createAndConfirm()}
            >
              {selected.size > 0 ? "Create & confirm" : "Create cohort"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Proposed groups from the matcher */}
      {proposed.length > 0 && (
        <Card variant="default" padding="md" radius="lg">
          <CardHeader>
            <CardTitle>Proposed groups</CardTitle>
          </CardHeader>
          <CardContent className="gap-3">
            {proposed.map((group, i) => (
              <div key={i} className="rounded-card border border-border/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-1.5">
                      {group.memberIds.map((builderId) => (
                        <Chip
                          key={builderId}
                          variant="default"
                          size="sm"
                          animated={false}
                        >
                          {builderName(builderId, identities)}
                        </Chip>
                      ))}
                    </div>
                    <p className="mt-2 text-sm text-foreground-secondary">
                      {group.rationale}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                    onClick={() => acceptGroup(group)}
                  >
                    Accept group
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Pending applicants table */}
      <Card variant="default" padding="md" radius="lg">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Pending applicants</CardTitle>
          <span className="text-xs text-foreground-secondary">
            {applicants.length} pending
          </span>
        </CardHeader>
        <CardContent className="gap-0">
          {loading ? (
            <p className="py-8 text-center text-sm text-foreground-secondary">
              Loading...
            </p>
          ) : error ? (
            <p className="py-8 text-center text-sm text-destructive">{error}</p>
          ) : applicants.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <Inbox
                size={32}
                strokeWidth={1.5}
                className="text-foreground-secondary"
                aria-hidden
              />
              <p className="text-sm text-foreground-secondary">
                No pending applicants. The queue is clear.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead>
                  <tr className="text-[11px] font-bold uppercase tracking-[1px] text-foreground-secondary">
                    <th className="w-10 py-2 pr-3">
                      <span className="sr-only">Select</span>
                    </th>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Building</th>
                    <th className="py-2 pr-4">Stuck on</th>
                    <th className="py-2 pr-4">Wants next</th>
                    <th className="py-2 pr-4">Level</th>
                    <th className="py-2 pr-0 text-right">Applied</th>
                  </tr>
                </thead>
                <tbody>
                  {applicants.map((m) => {
                    const isSelected = selected.has(m.id);
                    return (
                      <tr
                        key={m.id}
                        className={cn(
                          "border-t border-border/60 transition-colors hover:bg-muted/45",
                          isSelected && "bg-success/5",
                        )}
                      >
                        <td className="py-3 pr-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggle(m.id)}
                            aria-label={`Select ${builderName(m.builderId, identities)}`}
                            className="size-4 cursor-pointer rounded border-border accent-success focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/35"
                          />
                        </td>
                        <td className="py-3 pr-4 text-[13px] font-medium text-foreground">
                          {builderName(m.builderId, identities)}
                        </td>
                        <td className="py-3 pr-4 text-[13px] text-foreground-secondary">
                          {m.signals.currentBuild || "—"}
                        </td>
                        <td className="py-3 pr-4 text-[13px] text-foreground-secondary">
                          {m.signals.stuckOn || "—"}
                        </td>
                        <td className="py-3 pr-4 text-[12px] text-foreground-secondary/75">
                          {m.signals.wantToLearnNext || "—"}
                        </td>
                        <td className="py-3 pr-4">
                          <Chip variant="default" size="sm" animated={false}>
                            {SKILL_LEVEL_LABEL[m.signals.skillLevel] ??
                              m.signals.skillLevel}
                          </Chip>
                        </td>
                        <td className="py-3 pr-0 text-right text-[12px] text-foreground-secondary">
                          {formatTimestamp(m.appliedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

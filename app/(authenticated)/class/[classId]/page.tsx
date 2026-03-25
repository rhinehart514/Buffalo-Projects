"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { StudentRosterTable } from "./components/StudentRosterTable";

import { getIdToken } from "@/lib/getIdToken";
import type { RosterEntry } from "@/types/institutional";

interface ClassData {
  id: string;
  name: string;
  inviteCode: string;
  semester?: string;
  institution?: string;
}

export default function ClassRosterPage() {
  const params = useParams<{ classId: string }>();
  const [classData, setClassData] = useState<ClassData | null>(null);
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchClass = useCallback(async () => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        setLoading(false);
        return;
      }

      const res = await fetch(`/api/classes/${params.classId}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error ?? "Failed to load class");
        setLoading(false);
        return;
      }

      const data = (await res.json()) as {
        class: ClassData;
        roster: RosterEntry[];
      };
      setClassData(data.class);
      setRoster(data.roster);
      setLoading(false);
    } catch {
      setError("Failed to load class");
      setLoading(false);
    }
  }, [params.classId]);

  useEffect(() => {
    void fetchClass();
  }, [fetchClass]);

  const copyInviteLink = async () => {
    if (!classData) {
      return;
    }
    const link = `${window.location.origin}/join/${classData.inviteCode}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success("Invite link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy link");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <p className="text-sm text-muted-foreground">Loading class...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="text-center space-y-3">
          <p className="text-sm text-destructive">{error}</p>
          <Link
            href="/dashboard"
            className="text-sm text-primary hover:text-primary/80 transition-colors"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!classData) {
    return null;
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10 md:px-8 md:py-14">
      {/* Header */}
      <div className="mb-8 space-y-4">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors"
        >
          &larr; Dashboard
        </Link>

        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-foreground">
              {classData.name}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {classData.institution && `${classData.institution} · `}
              {classData.semester && `${classData.semester} · `}
              {roster.length} student{roster.length !== 1 ? "s" : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void copyInviteLink()}
            className="shrink-0 rounded-button border border-border bg-card px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:border-border-hover transition-colors"
          >
            {copied ? "Copied!" : "Copy invite link"}
          </button>
        </div>

        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">
            Invite link:{" "}
            <span className="text-primary font-mono">
              buffaloprojects.com/join/{classData.inviteCode}
            </span>
          </p>
        </div>
      </div>

      {/* Roster */}
      <StudentRosterTable roster={roster} />
    </div>
  );
}

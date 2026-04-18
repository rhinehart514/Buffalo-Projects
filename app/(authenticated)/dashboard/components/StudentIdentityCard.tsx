"use client";

import { IconSchool } from "@tabler/icons-react";
import { useState } from "react";
import { toast } from "sonner";

import type { AITool, Availability, Builder } from "@/types/accelerator";

const AI_TOOLS: { value: AITool; label: string }[] = [
  { value: "claude", label: "Claude" },
  { value: "chatgpt", label: "ChatGPT" },
  { value: "gemini", label: "Gemini" },
  { value: "cursor", label: "Cursor" },
  { value: "copilot", label: "Copilot" },
  { value: "v0", label: "v0" },
  { value: "replit", label: "Replit" },
  { value: "lovable", label: "Lovable" },
  { value: "n8n", label: "n8n" },
  { value: "zapier", label: "Zapier" },
  { value: "make", label: "Make" },
  { value: "other", label: "Other" },
];

const AVAILABILITY_OPTIONS: { value: Availability; label: string }[] = [
  { value: "internship", label: "Internship" },
  { value: "full-time", label: "Full-time" },
  { value: "freelance", label: "Freelance" },
  { value: "not-looking", label: "Not looking" },
];

function isStudentProfileComplete(b: Builder): boolean {
  return Boolean(
    b.school &&
      b.major &&
      b.gradYear &&
      b.targetRoles?.length &&
      b.availability,
  );
}

export function StudentIdentityCard({
  builder,
  onUpdated,
}: {
  builder: Builder;
  onUpdated?: (b: Builder) => void;
}) {
  const [open, setOpen] = useState(!isStudentProfileComplete(builder));
  const [school, setSchool] = useState(builder.school ?? "");
  const [major, setMajor] = useState(builder.major ?? "");
  const [gradYear, setGradYear] = useState<string>(
    builder.gradYear ? String(builder.gradYear) : "",
  );
  const [targetRolesRaw, setTargetRolesRaw] = useState(
    (builder.targetRoles ?? []).join(", "),
  );
  const [availability, setAvailability] = useState<Availability | "">(
    builder.availability ?? "",
  );
  const [aiTools, setAiTools] = useState<AITool[]>(builder.aiTools ?? []);
  const [saving, setSaving] = useState(false);

  if (!open && isStudentProfileComplete(builder)) {
    return null;
  }

  const toggleTool = (tool: AITool) => {
    setAiTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool],
    );
  };

  const handleSave = async () => {
    const targetRoles = targetRolesRaw
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean)
      .slice(0, 5);
    const gy = Number(gradYear);
    if (!school.trim() || !major.trim() || !gy || !availability) {
      toast.error("Fill school, major, grad year, and availability.");
      return;
    }
    setSaving(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const idToken = await getAuth().currentUser?.getIdToken();
      if (!idToken) {
        toast.error("Sign in required.");
        return;
      }
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          school: school.trim(),
          major: major.trim(),
          gradYear: gy,
          targetRoles,
          availability,
          aiTools,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error ?? "Couldn't save.");
        return;
      }
      const data = (await res.json()) as { builder: Builder };
      toast.success("Student profile saved.");
      onUpdated?.(data.builder);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-5 md:p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-2 text-primary">
          <IconSchool size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-semibold text-foreground">
            Complete your student profile
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Employers and universities filter by these fields. Takes 60 seconds.
          </p>
        </div>
        {isStudentProfileComplete(builder) && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Close
          </button>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            School
          </label>
          <input
            type="text"
            value={school}
            onChange={(e) => setSchool(e.target.value)}
            placeholder="University at Buffalo"
            className="h-10 w-full rounded-md border border-border bg-input px-3 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Major
          </label>
          <input
            type="text"
            value={major}
            onChange={(e) => setMajor(e.target.value)}
            placeholder="Computer Science"
            className="h-10 w-full rounded-md border border-border bg-input px-3 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Graduation year
          </label>
          <input
            type="number"
            min={2020}
            max={2040}
            value={gradYear}
            onChange={(e) => setGradYear(e.target.value)}
            placeholder="2027"
            className="h-10 w-full rounded-md border border-border bg-input px-3 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Availability
          </label>
          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value as Availability)}
            className="h-10 w-full rounded-md border border-border bg-input px-3 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30"
          >
            <option value="">Select…</option>
            {AVAILABILITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Target roles (comma-separated, up to 5)
          </label>
          <input
            type="text"
            value={targetRolesRaw}
            onChange={(e) => setTargetRolesRaw(e.target.value)}
            placeholder="Frontend Engineer, Product Designer, Founding Engineer"
            className="h-10 w-full rounded-md border border-border bg-input px-3 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-2 block text-xs font-medium text-muted-foreground">
            AI tools you use
          </label>
          <div className="flex flex-wrap gap-2">
            {AI_TOOLS.map((t) => {
              const on = aiTools.includes(t.value);
              return (
                <button
                  type="button"
                  key={t.value}
                  onClick={() => toggleTool(t.value)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    on
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border bg-surface text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="rounded-button bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save student profile"}
        </button>
      </div>
    </div>
  );
}

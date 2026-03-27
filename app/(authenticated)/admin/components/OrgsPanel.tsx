"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import type { OrgItem } from "../types";

import { getIdToken } from "@/lib/getIdToken";

export function OrgsPanel() {
  const [orgs, setOrgs] = useState<OrgItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    linkedinUrl: "",
    description: "",
  });
  const [addMemberOrgId, setAddMemberOrgId] = useState<string | null>(null);
  const [memberEmail, setMemberEmail] = useState("");

  const fetchOrgs = async () => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }
      const res = await fetch("/api/admin/organizations", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { organizations: OrgItem[] };
        setOrgs(data.organizations ?? []);
      }
    } catch (err) {
      console.error("Failed to getIdToken:", err);
      toast.error("Failed to load organizations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchOrgs();
  }, []);

  const handleCreate = async () => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }
      const res = await fetch("/api/admin/organizations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: form.name,
          slug: form.slug.toLowerCase().replace(/[^a-z0-9-]/g, ""),
          linkedinUrl: form.linkedinUrl || undefined,
          description: form.description || undefined,
          memberUids: [],
        }),
      });

      if (res.ok) {
        toast.success("Organization created");
        setForm({ name: "", slug: "", linkedinUrl: "", description: "" });
        setShowForm(false);
        await fetchOrgs();
      } else {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(data.error ?? "Failed to create organization");
      }
    } catch (err) {
      console.error("Failed to fetchOrgs:", err);
      toast.error("Failed to create organization");
    }
  };

  const handleAddMember = async (orgId: string) => {
    if (!memberEmail.trim()) {
      return;
    }
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      // Look up builder by email to get their UID
      const buildersRes = await fetch("/api/admin/builders", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!buildersRes.ok) {
        toast.error("Failed to look up builders");
        return;
      }
      const builders = (await buildersRes.json()) as {
        uid: string;
        email: string;
        name: string;
      }[];
      const builder = builders.find(
        (b) => b.email.toLowerCase() === memberEmail.trim().toLowerCase(),
      );
      if (!builder) {
        toast.error(
          "No builder found with that email. They need to sign up first.",
        );
        return;
      }

      const res = await fetch(`/api/admin/organizations/${orgId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ addMemberUid: builder.uid }),
      });

      if (res.ok) {
        toast.success(`Added ${builder.name} to the org`);
        setMemberEmail("");
        setAddMemberOrgId(null);
        await fetchOrgs();
      }
    } catch (err) {
      console.error("Failed to admin/organizations/$:", err);
      toast.error("Failed to add member");
    }
  };

  const handleRemoveMember = async (orgId: string, uid: string) => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }
      const res = await fetch(`/api/admin/organizations/${orgId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ removeMemberUid: uid }),
      });
      if (res.ok) {
        toast.success("Member removed");
        await fetchOrgs();
      }
    } catch (err) {
      console.error("Failed to admin/organizations/$:", err);
      toast.error("Failed to remove member");
    }
  };

  if (loading) {
    return (
      <div className="mt-8 py-10 text-center text-muted-foreground">
        Loading...
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {orgs.length} organization{orgs.length !== 1 ? "s" : ""}
        </p>
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all"
        >
          {showForm ? "Cancel" : "+ Add organization"}
        </button>
      </div>

      {showForm && (
        <div className="border border-border p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <input
              placeholder="Organization name"
              value={form.name}
              onChange={(e) => {
                const name = e.target.value;
                setForm((f) => ({
                  ...f,
                  name,
                  // Auto-generate slug from name
                  slug: name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, ""),
                }));
              }}
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <input
              placeholder="Slug (url-safe)"
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <input
              placeholder="LinkedIn company page URL"
              value={form.linkedinUrl}
              onChange={(e) =>
                setForm((f) => ({ ...f, linkedinUrl: e.target.value }))
              }
              className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <textarea
              placeholder="Description (optional)"
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              rows={2}
              className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <button
            onClick={() => void handleCreate()}
            disabled={!form.name || !form.slug}
            className="rounded-full bg-primary px-6 py-2 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-30"
          >
            Create organization
          </button>
        </div>
      )}

      <div className="space-y-4">
        {orgs.map((org) => (
          <div key={org.id} className="border border-border p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-foreground">
                    {org.name}
                  </h3>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    /org/{org.slug}
                  </span>
                </div>
                {org.description && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {org.description}
                  </p>
                )}
                {org.linkedinUrl && (
                  <a
                    href={org.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-primary hover:text-primary/80 transition-colors mt-1 inline-block"
                  >
                    LinkedIn →
                  </a>
                )}
              </div>
              <span className="text-xs text-muted-foreground">
                {org.memberUids.length} member
                {org.memberUids.length !== 1 ? "s" : ""}
              </span>
            </div>

            {/* Members */}
            {org.memberUids.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Members
                </p>
                {org.memberUids.map((uid) => (
                  <div
                    key={uid}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="text-muted-foreground font-mono truncate">
                      {uid}
                    </span>
                    <button
                      onClick={() => void handleRemoveMember(org.id, uid)}
                      className="text-red-400/50 hover:text-red-400 transition-colors ml-2"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add member */}
            {addMemberOrgId === org.id ? (
              <div className="flex gap-2">
                <input
                  placeholder="Builder email address"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      void handleAddMember(org.id);
                    }
                  }}
                  className="flex-1 border border-border bg-transparent px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground"
                />
                <button
                  onClick={() => void handleAddMember(org.id)}
                  className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  Add
                </button>
                <button
                  onClick={() => {
                    setAddMemberOrgId(null);
                    setMemberEmail("");
                  }}
                  className="text-xs text-muted-foreground"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAddMemberOrgId(org.id)}
                className="text-xs text-primary hover:text-primary/80 transition-colors"
              >
                + Add member
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

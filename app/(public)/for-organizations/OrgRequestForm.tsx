"use client";

import { m } from "framer-motion";
import type React from "react";
import { useState } from "react";
import { toast } from "sonner";

import type { OrgType } from "@/types/accelerator";

const EASE: [number, number, number, number] = [0.25, 0.1, 0.25, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay, ease: EASE },
  }),
};

const ORG_TYPES: { value: OrgType; label: string }[] = [
  { value: "accelerator", label: "Accelerator / Incubator" },
  { value: "vc", label: "VC / Angel Group" },
  { value: "employer", label: "Employer" },
  { value: "nonprofit", label: "Nonprofit" },
  { value: "community", label: "Community Group" },
  { value: "government", label: "Government Agency" },
];

export function OrgRequestForm() {
  const [name, setName] = useState("");
  const [type, setType] = useState<OrgType>("employer");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [description, setDescription] = useState("");
  const [howToWork, setHowToWork] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contactName.trim() || !contactEmail.trim()) {
      toast.error("Name, contact name, and email are required.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/organizations/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type,
          websiteUrl: websiteUrl.trim() || undefined,
          linkedinUrl: linkedinUrl.trim() || undefined,
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          description: description.trim() || undefined,
          howToWork: howToWork.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error || "Something went wrong. Try again.");
        return;
      }

      setSubmitted(true);
    } catch (err) {
      console.error("Failed to res:", err);
      toast.error("Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <m.div
        className="rounded-xl border border-primary/20 bg-primary/5 p-8 text-center"
        variants={fadeUp}
        initial="hidden"
        animate="visible"
        custom={0}
      >
        <p className="text-lg font-semibold text-foreground">
          We received your request.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          We&apos;ll be in touch at{" "}
          <span className="text-foreground">{contactEmail}</span>.
        </p>
      </m.div>
    );
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-input px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/30 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20";

  return (
    <m.form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4"
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
      custom={0.1}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="org-name"
            className="mb-1 block text-xs text-muted-foreground"
          >
            Organization name <span className="text-destructive">*</span>
          </label>
          <input
            id="org-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Tech Buffalo"
            maxLength={100}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label
            htmlFor="org-type"
            className="mb-1 block text-xs text-muted-foreground"
          >
            Type <span className="text-destructive">*</span>
          </label>
          <select
            id="org-type"
            value={type}
            onChange={(e) => setType(e.target.value as OrgType)}
            className={inputClass}
          >
            {ORG_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="org-contact-name"
            className="mb-1 block text-xs text-muted-foreground"
          >
            Your name <span className="text-destructive">*</span>
          </label>
          <input
            id="org-contact-name"
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Jane Smith"
            maxLength={100}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label
            htmlFor="org-contact-email"
            className="mb-1 block text-xs text-muted-foreground"
          >
            Your email <span className="text-destructive">*</span>
          </label>
          <input
            id="org-contact-email"
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="jane@org.com"
            required
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="org-website"
            className="mb-1 block text-xs text-muted-foreground"
          >
            Website
          </label>
          <input
            id="org-website"
            type="url"
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://..."
            className={inputClass}
          />
        </div>
        <div>
          <label
            htmlFor="org-linkedin"
            className="mb-1 block text-xs text-muted-foreground"
          >
            LinkedIn page
          </label>
          <input
            id="org-linkedin"
            type="url"
            value={linkedinUrl}
            onChange={(e) => setLinkedinUrl(e.target.value)}
            placeholder="https://linkedin.com/company/..."
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="org-description"
          className="mb-1 block text-xs text-muted-foreground"
        >
          About your organization
        </label>
        <textarea
          id="org-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What does your organization do?"
          maxLength={1000}
          rows={3}
          className={inputClass + " resize-none"}
        />
      </div>

      <div>
        <label
          htmlFor="org-how-to-work"
          className="mb-1 block text-xs text-muted-foreground"
        >
          How would you like to work with builders?
        </label>
        <textarea
          id="org-how-to-work"
          value={howToWork}
          onChange={(e) => setHowToWork(e.target.value)}
          placeholder="Internships, mentorship, hiring, sponsorship, events..."
          maxLength={1000}
          rows={2}
          className={inputClass + " resize-none"}
        />
      </div>

      <button
        type="submit"
        disabled={
          submitting ||
          !name.trim() ||
          !contactName.trim() ||
          !contactEmail.trim()
        }
        className="rounded-full bg-primary px-7 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110 disabled:opacity-50"
      >
        {submitting ? "Submitting..." : "Request to partner"}
      </button>
    </m.form>
  );
}

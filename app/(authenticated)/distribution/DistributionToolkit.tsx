/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-misused-promises, @typescript-eslint/no-floating-promises */
"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";

import { useAuthStore } from "@/stores/authStore";

/* ═══════════════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════════════ */
interface Target {
  id: string;
  name: string;
  channel: string;
  url?: string;
  status: "identified" | "contacted" | "responded" | "converted";
  notes?: string;
}

interface ContentPiece {
  id: string;
  platform: string;
  content: string;
  status: "draft" | "published" | "scheduled";
  publishedUrl?: string;
  metrics?: { views?: number; clicks?: number; signups?: number };
}

type Tool = "targets" | "messages" | "repurpose" | "tracker";

const TOOLS: { id: Tool; label: string; desc: string }[] = [
  {
    id: "targets",
    label: "Target List Builder",
    desc: "AI generates 50 specific people/communities to reach",
  },
  {
    id: "messages",
    label: "Message Crafter",
    desc: "Personalized outreach messages for each target",
  },
  {
    id: "repurpose",
    label: "Content Repurposer",
    desc: "Turn one piece of content into 5 platform-specific posts",
  },
  {
    id: "tracker",
    label: "Distribution Tracker",
    desc: "Track outreach, responses, and conversion rates",
  },
];

/* ═══════════════════════════════════════════════════════════════
   TARGET LIST BUILDER
   ═══════════════════════════════════════════════════════════════ */
function TargetListBuilder({ builderId }: { builderId: string }) {
  const [projectDesc, setProjectDesc] = useState("");
  const [audience, setAudience] = useState("");
  const [lane, setLane] = useState<"virality" | "content" | "outreach">(
    "outreach",
  );
  const [loading, setLoading] = useState(false);
  const [targets, setTargets] = useState<Target[]>([]);
  const [error, setError] = useState("");

  const generate = async () => {
    if (!projectDesc.trim()) {return;}
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/ai/targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          builderId,
          projectDescription: projectDesc,
          targetAudience: audience,
          distributionLane: lane,
        }),
      });
      if (!res.ok) {throw new Error("Failed to generate targets");}
      const data = await res.json();
      setTargets(data.targets ?? []);
    } catch {
      setError("Failed to generate. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const saveTarget = async (target: Target) => {
    await fetch("/api/distribution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "addTarget",
        builderId,
        target: { name: target.name, channel: target.channel, url: target.url },
      }),
    });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
            describe your project
          </label>
          <textarea
            value={projectDesc}
            onChange={(e) => setProjectDesc(e.target.value)}
            placeholder="what does it do? who is it for?"
            rows={3}
            className="w-full resize-none border-b border-white/10 bg-transparent py-3 text-white outline-none transition-colors placeholder:text-white/20 focus:border-[#3B82F6]/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
            target audience
          </label>
          <input
            type="text"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            placeholder="college students, small business owners, developers..."
            className="w-full border-b border-white/10 bg-transparent py-3 text-white outline-none transition-colors placeholder:text-white/20 focus:border-[#3B82F6]/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
            distribution lane
          </label>
          <div className="flex gap-3 pt-2">
            {(["virality", "content", "outreach"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLane(l)}
                className={`border px-4 py-2 text-sm transition-all ${
                  lane === l
                    ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                    : "border-white/10 text-white/40 hover:border-white/30"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => void generate()}
          disabled={loading || !projectDesc.trim()}
          className="mt-4 rounded bg-[#3B82F6] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#2563EB] disabled:opacity-40"
        >
          {loading ? "Generating..." : "Generate 50 targets →"}
        </button>

        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>

      {targets.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-white/30">
            {targets.length} targets generated
          </p>
          {targets.map((t, i) => (
            <div
              key={t.id || i}
              className="flex items-center justify-between border-b border-white/5 py-3"
            >
              <div>
                <p className="text-sm text-white">{t.name}</p>
                <p className="text-xs text-white/30">{t.channel}</p>
              </div>
              <button
                onClick={() => void saveTarget(t)}
                className="text-xs text-[#3B82F6] hover:text-[#2563EB]"
              >
                save
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MESSAGE CRAFTER
   ═══════════════════════════════════════════════════════════════ */
function MessageCrafter({ builderId }: { builderId: string }) {
  const [targetName, setTargetName] = useState("");
  const [targetContext, setTargetContext] = useState("");
  const [projectDesc, setProjectDesc] = useState("");
  const [tone, setTone] = useState<"casual" | "professional" | "bold">(
    "casual",
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const generate = async () => {
    if (!targetName.trim() || !projectDesc.trim()) {return;}
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/ai/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          builderId,
          targetName,
          targetContext,
          projectDescription: projectDesc,
          tone,
        }),
      });
      if (!res.ok) {throw new Error("Failed");}
      const data = await res.json();
      setMessage(data.message ?? "");
    } catch {
      setError("Failed to generate. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
            who are you reaching out to?
          </label>
          <input
            type="text"
            value={targetName}
            onChange={(e) => setTargetName(e.target.value)}
            placeholder="name or handle"
            className="w-full border-b border-white/10 bg-transparent py-3 text-white outline-none placeholder:text-white/20 focus:border-[#3B82F6]/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
            context about them
          </label>
          <input
            type="text"
            value={targetContext}
            onChange={(e) => setTargetContext(e.target.value)}
            placeholder="founder of X, runs Y community, posted about Z"
            className="w-full border-b border-white/10 bg-transparent py-3 text-white outline-none placeholder:text-white/20 focus:border-[#3B82F6]/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
            your project (one sentence)
          </label>
          <input
            type="text"
            value={projectDesc}
            onChange={(e) => setProjectDesc(e.target.value)}
            placeholder="what you built and why it matters to them"
            className="w-full border-b border-white/10 bg-transparent py-3 text-white outline-none placeholder:text-white/20 focus:border-[#3B82F6]/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
            tone
          </label>
          <div className="flex gap-3 pt-2">
            {(["casual", "professional", "bold"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTone(t)}
                className={`border px-4 py-2 text-sm transition-all ${
                  tone === t
                    ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                    : "border-white/10 text-white/40 hover:border-white/30"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => void generate()}
          disabled={loading || !targetName.trim() || !projectDesc.trim()}
          className="mt-4 rounded bg-[#3B82F6] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#2563EB] disabled:opacity-40"
        >
          {loading ? "Crafting..." : "Craft message →"}
        </button>

        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>

      {message && (
        <div className="border-l-2 border-[#3B82F6]/30 pl-6">
          <p className="text-xs uppercase tracking-[0.2em] text-white/30 mb-3">
            generated message
          </p>
          <p className="text-white/70 leading-relaxed whitespace-pre-wrap">
            {message}
          </p>
          <button
            onClick={() => void navigator.clipboard.writeText(message)}
            className="mt-4 text-xs text-[#3B82F6] hover:text-[#2563EB]"
          >
            copy to clipboard
          </button>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CONTENT REPURPOSER
   ═══════════════════════════════════════════════════════════════ */
function ContentRepurposer({ builderId }: { builderId: string }) {
  const [originalContent, setOriginalContent] = useState("");
  const [platforms, setPlatforms] = useState<string[]>(["twitter", "linkedin"]);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ContentPiece[]>([]);
  const [error, setError] = useState("");

  const togglePlatform = (p: string) => {
    setPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );
  };

  const generate = async () => {
    if (!originalContent.trim() || platforms.length === 0) {return;}
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/ai/repurpose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          builderId,
          originalContent,
          targetPlatforms: platforms,
        }),
      });
      if (!res.ok) {throw new Error("Failed");}
      const data = await res.json();
      setResults(data.versions ?? []);
    } catch {
      setError("Failed to repurpose. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const allPlatforms = [
    "twitter",
    "linkedin",
    "reddit",
    "instagram",
    "tiktok",
    "email",
    "discord",
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
            original content
          </label>
          <textarea
            value={originalContent}
            onChange={(e) => setOriginalContent(e.target.value)}
            placeholder="paste your blog post, tweet thread, demo video script, or any content"
            rows={6}
            className="w-full resize-none border-b border-white/10 bg-transparent py-3 text-white outline-none placeholder:text-white/20 focus:border-[#3B82F6]/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
            target platforms
          </label>
          <div className="flex flex-wrap gap-2 pt-2">
            {allPlatforms.map((p) => (
              <button
                key={p}
                onClick={() => togglePlatform(p)}
                className={`border px-3 py-1.5 text-xs transition-all ${
                  platforms.includes(p)
                    ? "border-[#3B82F6] bg-[#3B82F6]/10 text-[#3B82F6]"
                    : "border-white/10 text-white/30 hover:border-white/20"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => void generate()}
          disabled={loading || !originalContent.trim() || platforms.length === 0}
          className="mt-4 rounded bg-[#3B82F6] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#2563EB] disabled:opacity-40"
        >
          {loading ? "Repurposing..." : `Repurpose for ${platforms.length} platforms →`}
        </button>

        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>

      {results.length > 0 && (
        <div className="space-y-6">
          {results.map((r, i) => (
            <div key={i} className="border-l-2 border-white/10 pl-6">
              <p className="text-xs uppercase tracking-[0.2em] text-[#3B82F6]/60 mb-2">
                {r.platform}
              </p>
              <p className="text-white/60 leading-relaxed whitespace-pre-wrap text-sm">
                {r.content}
              </p>
              <button
                onClick={() => void navigator.clipboard.writeText(r.content)}
                className="mt-2 text-xs text-white/30 hover:text-[#3B82F6]"
              >
                copy
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   DISTRIBUTION TRACKER
   ═══════════════════════════════════════════════════════════════ */
function DistributionTracker({ builderId }: { builderId: string }) {
  const [targets, setTargets] = useState<Target[]>([]);
  const [content, setContent] = useState<ContentPiece[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [tRes, cRes] = await Promise.all([
          fetch(`/api/distribution?builderId=${builderId}&type=targets`),
          fetch(`/api/distribution?builderId=${builderId}&type=content`),
        ]);
        if (tRes.ok) {
          const tData = await tRes.json();
          setTargets(tData.targets ?? []);
        }
        if (cRes.ok) {
          const cData = await cRes.json();
          setContent(cData.content ?? []);
        }
      } catch {
        // fail silently
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [builderId]);

  const statusCounts = {
    identified: targets.filter((t) => t.status === "identified").length,
    contacted: targets.filter((t) => t.status === "contacted").length,
    responded: targets.filter((t) => t.status === "responded").length,
    converted: targets.filter((t) => t.status === "converted").length,
  };

  const updateTargetStatus = async (
    targetId: string,
    status: Target["status"],
  ) => {
    await fetch("/api/distribution", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "updateTarget",
        builderId,
        targetId,
        updates: { status },
      }),
    });
    setTargets((prev) =>
      prev.map((t) => (t.id === targetId ? { ...t, status } : t)),
    );
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-white/20">Loading tracker...</div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Funnel metrics */}
      <div className="grid grid-cols-4 gap-4">
        {(
          [
            { key: "identified", label: "Identified", color: "text-white/40" },
            { key: "contacted", label: "Contacted", color: "text-yellow-400" },
            { key: "responded", label: "Responded", color: "text-[#3B82F6]" },
            { key: "converted", label: "Converted", color: "text-green-400" },
          ] as const
        ).map(({ key, label, color }) => (
          <div key={key} className="border border-white/5 p-4">
            <p className={`text-2xl font-bold ${color}`}>
              {statusCounts[key]}
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.15em] text-white/30">
              {label}
            </p>
          </div>
        ))}
      </div>

      {/* Conversion rate */}
      {targets.length > 0 && (
        <div className="border-l-2 border-[#3B82F6]/20 pl-6">
          <p className="text-sm text-white/40">
            Response rate:{" "}
            <span className="text-white">
              {statusCounts.contacted > 0
                ? Math.round(
                    (statusCounts.responded / statusCounts.contacted) * 100,
                  )
                : 0}
              %
            </span>
            {" · "}
            Conversion rate:{" "}
            <span className="text-white">
              {statusCounts.responded > 0
                ? Math.round(
                    (statusCounts.converted / statusCounts.responded) * 100,
                  )
                : 0}
              %
            </span>
          </p>
        </div>
      )}

      {/* Target list */}
      <div>
        <p className="mb-4 text-xs uppercase tracking-[0.2em] text-white/30">
          targets ({targets.length})
        </p>
        {targets.length === 0 ? (
          <p className="text-sm text-white/20">
            No targets yet. Use the Target List Builder to generate some.
          </p>
        ) : (
          <div className="space-y-1">
            {targets.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between border-b border-white/5 py-3"
              >
                <div>
                  <p className="text-sm text-white">{t.name}</p>
                  <p className="text-xs text-white/30">{t.channel}</p>
                </div>
                <select
                  value={t.status}
                  onChange={(e) =>
                    void updateTargetStatus(
                      t.id,
                      e.target.value as Target["status"],
                    )
                  }
                  className="border border-white/10 bg-black px-2 py-1 text-xs text-white/60 outline-none"
                >
                  <option value="identified">identified</option>
                  <option value="contacted">contacted</option>
                  <option value="responded">responded</option>
                  <option value="converted">converted</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Content pieces */}
      <div>
        <p className="mb-4 text-xs uppercase tracking-[0.2em] text-white/30">
          content ({content.length})
        </p>
        {content.length === 0 ? (
          <p className="text-sm text-white/20">
            No content yet. Use the Content Repurposer to create some.
          </p>
        ) : (
          <div className="space-y-3">
            {content.map((c) => (
              <div
                key={c.id}
                className="border-l-2 border-white/10 pl-4 py-2"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#3B82F6]">{c.platform}</span>
                  <span
                    className={`text-xs ${
                      c.status === "published"
                        ? "text-green-400"
                        : c.status === "scheduled"
                          ? "text-yellow-400"
                          : "text-white/30"
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/50 line-clamp-2">
                  {c.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN TOOLKIT
   ═══════════════════════════════════════════════════════════════ */
export function DistributionToolkit() {
  const { user } = useAuthStore();
  const [activeTool, setActiveTool] = useState<Tool>("targets");
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contentRef.current) {return;}
    gsap.fromTo(
      contentRef.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
    );
  }, [activeTool]);

  const builderId = user?.uid ?? "anonymous";

  return (
    <div className="min-h-screen bg-black px-6 pt-28 pb-20 md:px-16 lg:px-24">
      <div className="mx-auto max-w-4xl">
        <p className="text-xs uppercase tracking-[0.2em] text-[#3B82F6]">
          Distribution Toolkit
        </p>
        <h1 className="mt-4 text-3xl font-bold text-white">
          Get your thing in front of people.
        </h1>
        <p className="mt-2 text-white/40">
          AI-powered tools for the hard part — finding users, crafting messages,
          and tracking what works.
        </p>

        {/* Tool tabs */}
        <div className="mt-12 flex gap-1 border-b border-white/5">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTool(t.id)}
              className={`px-4 py-3 text-sm transition-colors ${
                activeTool === t.id
                  ? "border-b-2 border-[#3B82F6] text-white"
                  : "text-white/30 hover:text-white/60"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Active tool description */}
        <p className="mt-6 text-sm text-white/30">
          {TOOLS.find((t) => t.id === activeTool)?.desc}
        </p>

        {/* Tool content */}
        <div ref={contentRef} key={activeTool} className="mt-8">
          {activeTool === "targets" && (
            <TargetListBuilder builderId={builderId} />
          )}
          {activeTool === "messages" && (
            <MessageCrafter builderId={builderId} />
          )}
          {activeTool === "repurpose" && (
            <ContentRepurposer builderId={builderId} />
          )}
          {activeTool === "tracker" && (
            <DistributionTracker builderId={builderId} />
          )}
        </div>
      </div>
    </div>
  );
}

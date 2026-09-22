import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { intelligenceEnabled } from "@/intelligence/runtime";
import { DiscoverySearch } from "@/intelligence/ui/DiscoverySearch";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Chat with Buffalo | Buffalo Projects",
  description:
    "Describe what you are trying to do and search current, source-backed Buffalo opportunities.",
  robots: { index: false, follow: false },
};

export default function BuffaloChatPage() {
  if (!intelligenceEnabled()) {
    notFound();
  }

  return (
    <div className="intel-page">
      <header className="intel-heading">
        <p className="intel-eyebrow">Buffalo Projects</p>
        <h1>Chat with Buffalo.</h1>
        <p>
          Tell us what you are trying to do. Buffalo Projects will search
          current public evidence for a useful next step.
        </p>
        <p className="intel-note">
          This is source-backed discovery, not a general AI assistant. Public
          requests are not saved or sent to a model.
        </p>
        <a href="/">Back to the map</a>
      </header>
      <DiscoverySearch />
    </div>
  );
}

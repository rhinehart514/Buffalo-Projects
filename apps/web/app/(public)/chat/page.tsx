import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/Button";
import { intelligenceEnabled } from "@/intelligence/runtime";
import { ChatDiscovery } from "@/intelligence/ui/ChatDiscovery";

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
    <div className="intel-page intel-chat-page">
      <header className="intel-chat-header">
        <div className="intel-chat-title">
          <span>Buffalo Projects</span>
          <span aria-hidden="true">/</span>
          <h1>Chat</h1>
        </div>
        <ButtonLink href="/" variant="secondary" size="sm">
          Explore the map
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
          </svg>
        </ButtonLink>
      </header>
      <ChatDiscovery />
    </div>
  );
}

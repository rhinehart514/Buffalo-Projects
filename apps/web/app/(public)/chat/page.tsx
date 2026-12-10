import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { intelligenceEnabled } from "@/intelligence/policy";
import { ChatDiscovery } from "@/intelligence/ui/ChatDiscovery";
import { publicPageMetadata } from "@/lib/publicPages";

export const dynamic = "force-dynamic";
export const metadata: Metadata = publicPageMetadata({
  title: "Chat with Buffalo",
  description:
    "Describe what you are trying to do and search current, source-backed Buffalo opportunities.",
  robots: { index: false, follow: false },
});

export default function BuffaloChatPage() {
  if (!intelligenceEnabled()) {
    notFound();
  }

  return (
    <div className="intel-frame intel-page intel-chat-page">
      <header className="intel-chat-header">
        <div className="intel-chat-title">
          <span>Buffalo Projects</span>
          <span aria-hidden="true">/</span>
          <h1>Chat</h1>
        </div>
        <ButtonLink href="/map" variant="secondary" size="sm">
          Explore the map
          <Icon name="forward" />
        </ButtonLink>
      </header>
      <ChatDiscovery />
    </div>
  );
}

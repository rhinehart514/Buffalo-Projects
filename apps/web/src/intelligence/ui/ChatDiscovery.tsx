"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { chatOutputSchema, type ChatOutput } from "../chatContracts";
import { discoverInputSchema, type DiscoveryInput } from "../contracts";

import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";

import "./intelligence.css";

const prompts = [
  "I want to meet people building with AI",
  "Find a hands-on event this month",
  "I know CAD and want to help on a project",
];

function BuffaloMark({ large = false }: { large?: boolean }) {
  return (
    <span
      className={large ? "intel-chat-avatar is-large" : "intel-chat-avatar"}
      aria-hidden="true"
    >
      <Image
        src="/brand/buffalo-projects-chatgpt.png"
        alt=""
        width={large ? 48 : 32}
        height={large ? 48 : 32}
        priority={large}
      />
    </span>
  );
}

function ArrowUpIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 15.5v-11M5.5 9 10 4.5 14.5 9" />
    </svg>
  );
}

function ArrowOutIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M5 11 11 5M6 5h5v5" />
    </svg>
  );
}

function displayKind(kind: string) {
  return kind.replaceAll("_", " ");
}

async function chatBuffalo(input: DiscoveryInput): Promise<ChatOutput> {
  const response = await fetch("/api/intelligence/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      response.status === 429
        ? "Too many messages. Try again shortly."
        : "Buffalo discovery is unavailable right now.",
    );
  }
  return chatOutputSchema.parse(await response.json());
}

export function ChatDiscovery({
  chat = chatBuffalo,
}: {
  chat?: (input: DiscoveryInput) => Promise<ChatOutput>;
}) {
  const [draft, setDraft] = useState("");
  const [request, setRequest] = useState<string | null>(null);
  const [result, setResult] = useState<ChatOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const turn = useRef(0);

  async function send(message: string) {
    const input = discoverInputSchema.parse({ request: message });
    const currentTurn = ++turn.current;
    setRequest(input.request);
    setDraft("");
    setResult(null);
    setError(null);
    setBusy(true);
    try {
      const output = await chat(input);
      if (turn.current === currentTurn) {
        setResult(output);
      }
    } catch (cause) {
      if (turn.current === currentTurn) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Buffalo discovery is unavailable right now.",
        );
      }
    } finally {
      if (turn.current === currentTurn) {
        setBusy(false);
      }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy && draft.trim().length >= 2) {
      void send(draft);
    }
  }

  function submitWithEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <section className="intel-chat" aria-label="Chat with Buffalo">
      <div
        className="intel-chat-thread"
        role="log"
        aria-live="polite"
        aria-busy={busy}
      >
        {!request ? (
          <div className="intel-chat-welcome">
            <BuffaloMark large />
            <h2>What are you trying to make happen?</h2>
            <p>
              Ask about people, projects, jobs, or events. Buffalo searches
              current public records and keeps the sources attached.
            </p>
            <div className="intel-chat-prompts" aria-label="Example prompts">
              {prompts.map((prompt) => (
                <Button
                  variant="ghost"
                  size="content"
                  type="button"
                  key={prompt}
                  onClick={() => {
                    void send(prompt);
                  }}
                >
                  <span>{prompt}</span>
                  <ArrowUpIcon />
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        {request ? (
          <article className="intel-chat-turn intel-chat-turn-user">
            <div className="intel-chat-bubble">
              <p>{request}</p>
            </div>
          </article>
        ) : null}

        {busy ? (
          <article
            className="intel-chat-turn intel-chat-turn-assistant"
            role="status"
          >
            <BuffaloMark />
            <div className="intel-chat-bubble intel-chat-thinking">
              <p>Searching current public records</p>
              <span className="intel-sr-only">
                Searching current public records
              </span>
            </div>
          </article>
        ) : null}

        {error ? (
          <article className="intel-chat-turn intel-chat-turn-assistant">
            <BuffaloMark />
            <div className="intel-chat-bubble intel-chat-error" role="alert">
              <p className="intel-chat-name">Buffalo</p>
              <p>{error}</p>
              <p>Your message was not saved.</p>
            </div>
          </article>
        ) : null}

        {result ? (
          <article className="intel-chat-turn intel-chat-turn-assistant">
            <BuffaloMark />
            <div className="intel-chat-bubble intel-chat-answer">
              <div className="intel-chat-answer-heading">
                <p className="intel-chat-name">Buffalo</p>
                <span>
                  {result.mode === "model" ? "AI-assisted" : "Local matching"}
                </span>
              </div>
              <p className="intel-chat-answer-copy">{result.answer}</p>
              {result.discovery.matches.length ? (
                <div className="intel-chat-result-group">
                  <h2>Places to start</h2>
                  <ol className="intel-chat-results">
                    {result.discovery.matches.map((match, index) => (
                      <li className="intel-chat-result" key={match.record.id}>
                        <span className="intel-chat-result-index">
                          {index + 1}
                        </span>
                        <div className="intel-chat-result-body">
                          <p className="intel-chat-result-kind">
                            {displayKind(match.record.kind)}
                          </p>
                          <h3>
                            <a href={match.record.url}>{match.record.title}</a>
                          </h3>
                          <p>{match.record.summary.slice(0, 240)}</p>
                          <div className="intel-chat-source">
                            <span>
                              {match.record.organization ?? "Public source"}
                            </span>
                            {match.record.location ? (
                              <span>{match.record.location}</span>
                            ) : null}
                            <a href={match.record.url}>
                              View source
                              <ArrowOutIcon />
                            </a>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
              <details className="intel-chat-coverage">
                <summary>Sources and limits</summary>
                <p>
                  {result.discovery.counts.scanned} published records
                  considered.{" "}
                  {result.mode === "model"
                    ? "A model summarized the retrieved public records; retrieval and source authority remained deterministic."
                    : "The response used deterministic local matching; no model was called."}
                </p>
                <ul>
                  {result.discovery.coverage.map((item) => (
                    <li key={item.kind}>
                      {item.kind}: {item.status} ({item.count})
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </article>
        ) : null}
      </div>

      <form className="intel-chat-composer-wrap" onSubmit={submit}>
        <div className="intel-chat-composer">
          <label className="intel-sr-only" htmlFor="buffalo-chat-message">
            Message Buffalo
          </label>
          <Textarea
            id="buffalo-chat-message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={submitWithEnter}
            minLength={2}
            maxLength={1000}
            rows={1}
            required
            placeholder="Ask what’s happening in Buffalo"
          />
          <Button
            size="icon"
            type="submit"
            disabled={busy || draft.trim().length < 2}
            aria-label="Send message"
          >
            <ArrowUpIcon />
          </Button>
        </div>
        <p>
          Buffalo can make mistakes. Check the linked sources. Messages may be
          processed by the configured AI Gateway and are not saved by Buffalo
          Projects.
        </p>
      </form>
    </section>
  );
}

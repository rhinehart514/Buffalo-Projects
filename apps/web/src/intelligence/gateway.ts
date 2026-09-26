import "server-only";

import { z } from "zod";

import { chatOutputSchema, type ChatOutput } from "./chatContracts";
import type { DiscoveryOutput } from "./contracts";

const gatewayUrl = "https://ai-gateway.vercel.sh/v1/chat/completions";
const defaultModel = "google/gemini-2.5-flash";
const answerSchema = z
  .object({
    answer: z.string().min(1).max(2400),
    citations: z.array(z.string()).max(8),
  })
  .strict();
const gatewayResponseSchema = z
  .object({
    choices: z
      .array(
        z
          .object({
            message: z.object({ content: z.string() }).passthrough(),
          })
          .passthrough(),
      )
      .min(1),
  })
  .passthrough();

function localAnswer(discovery: DiscoveryOutput): ChatOutput {
  const answer = discovery.matches.length
    ? `I found ${discovery.matches.length} source-backed possibilities. Start with the results below and verify current details with each source.`
    : "I did not find a supported match in the connected sources. That is a coverage gap, not proof that nothing exists.";
  return chatOutputSchema.parse({
    answer,
    citations: discovery.matches.slice(0, 3).map((match) => match.record.id),
    discovery,
    mode: "local",
    model: null,
  });
}

async function readGatewayResponse(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("AI Gateway returned no body");
  }
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) {
        break;
      }
      bytes += chunk.value.byteLength;
      if (bytes > 100_000) {
        await reader.cancel();
        throw new Error("AI Gateway response exceeded its size limit");
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  return gatewayResponseSchema.parse(
    JSON.parse(Buffer.concat(chunks).toString("utf8")),
  );
}

export async function answerWithGateway(
  request: string,
  discovery: DiscoveryOutput,
  fetcher: typeof fetch = fetch,
): Promise<ChatOutput> {
  const apiKey = process.env["AI_GATEWAY_API_KEY"];
  if (
    process.env["BUFFALO_CHAT_MODEL_ENABLED"] !== "1" ||
    !apiKey ||
    !discovery.matches.length
  ) {
    return localAnswer(discovery);
  }

  const allowedIds = new Set(discovery.matches.map((match) => match.record.id));
  const model = process.env["BUFFALO_CHAT_MODEL"] || defaultModel;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetcher(gatewayUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "X-Vercel-AI-App-Name": "Buffalo Projects Chat",
        "X-Vercel-AI-App-Url": "https://buffaloprojects.com/chat",
      },
      redirect: "error",
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        temperature: 0.2,
        max_tokens: 700,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "buffalo_chat_answer",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              properties: {
                answer: { type: "string", maxLength: 2400 },
                citations: {
                  type: "array",
                  maxItems: 8,
                  items: { type: "string" },
                },
              },
              required: ["answer", "citations"],
            },
          },
        },
        messages: [
          {
            role: "system",
            content:
              "You are Buffalo Projects discovery. Answer only from the supplied current public records. Be concise and practical. Never invent availability, eligibility, relationships, permissions, dates, or facts. Explain uncertainty. Cite only supplied record IDs. Do not claim that a match is a recommendation, endorsement, or guarantee.",
          },
          {
            role: "user",
            content: JSON.stringify({
              request,
              records: discovery.matches.map((match) => ({
                id: match.record.id,
                kind: match.record.kind,
                title: match.record.title,
                summary: match.record.summary.slice(0, 800),
                organization: match.record.organization,
                location: match.record.location,
                startsOn: match.record.startsOn,
                expiresOn: match.record.expiresOn,
                gaps: match.gaps,
              })),
            }),
          },
        ],
      }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return localAnswer(discovery);
    }
    const payload = await readGatewayResponse(response);
    const generated = answerSchema.parse(
      JSON.parse(payload.choices[0]!.message.content),
    );
    return chatOutputSchema.parse({
      answer: generated.answer,
      citations: generated.citations.filter((id) => allowedIds.has(id)),
      discovery,
      mode: "model",
      model,
    });
  } catch {
    return localAnswer(discovery);
  } finally {
    clearTimeout(timer);
  }
}

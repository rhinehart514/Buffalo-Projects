import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * POST /api/ai/chat
 *
 * AI Chat endpoint powered by Gemini. Requires authentication.
 * Rate limited to 3 requests per hour per user (stored in Firestore).
 */

const GEMINI_API_KEY =
  process.env["GEMINI_API_KEY"] ??
  process.env["NEXT_PUBLIC_GEMINI_API_KEY"] ??
  "";
const RATE_LIMIT_MAX = 3;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

const SYSTEM_PROMPT = `You are the Buffalo Projects AI Assistant. Buffalo Projects is a free builder accelerator based in Buffalo, NY. You help builders (participants) with:

- Questions about the platform, how it works, the 5-week cohort structure
- Requests for features or improvements to the platform
- Flagging bugs or issues they've encountered
- General questions about entrepreneurship, building products, and the accelerator

Keep responses concise and helpful. You're friendly but direct. If someone asks about something outside the scope of Buffalo Projects, gently redirect them.

When someone flags a bug or requests a feature, acknowledge it clearly and let them know the team will see it.

You do NOT have access to their project data or account details. If they ask about their specific project, let them know you can't see that but suggest where to look in the platform.`;

interface ChatMessage {
  role: "user" | "model";
  parts: { text: string }[];
}

interface ChatRequestBody {
  message: string;
  history?: { role: "user" | "assistant"; content: string }[];
}

/**
 * Check and enforce per-user rate limit using Firestore.
 * Returns { allowed, remaining, resetAt } or rejects with a 429 response.
 */
async function checkRateLimit(uid: string): Promise<{
  allowed: boolean;
  remaining: number;
  resetAt: number;
}> {
  const docRef = adminDb.collection("chatRateLimits").doc(uid);
  const now = Date.now();

  const doc = await docRef.get();
  const data = doc.data() as
    | { timestamps: number[]; windowStart: number }
    | undefined;

  if (!data) {
    // First request ever
    await docRef.set({ timestamps: [now], windowStart: now });
    return {
      allowed: true,
      remaining: RATE_LIMIT_MAX - 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    };
  }

  // Filter timestamps within the current window
  const validTimestamps = (data.timestamps ?? []).filter(
    (t: number) => now - t < RATE_LIMIT_WINDOW_MS,
  );

  if (validTimestamps.length >= RATE_LIMIT_MAX) {
    const oldestInWindow = Math.min(...validTimestamps);
    const resetAt = oldestInWindow + RATE_LIMIT_WINDOW_MS;
    return { allowed: false, remaining: 0, resetAt };
  }

  // Allow and record
  validTimestamps.push(now);
  await docRef.set({ timestamps: validTimestamps, windowStart: now });
  return {
    allowed: true,
    remaining: RATE_LIMIT_MAX - validTimestamps.length,
    resetAt: (validTimestamps[0] ?? now) + RATE_LIMIT_WINDOW_MS,
  };
}

export async function POST(request: Request) {
  // --- Auth gate ---
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Sign in to use AI Chat." },
      { status: 401 },
    );
  }

  // --- Rate limit gate ---
  const rateCheck = await checkRateLimit(decoded.uid);
  if (!rateCheck.allowed) {
    const retryAfterSec = Math.ceil((rateCheck.resetAt - Date.now()) / 1000);
    return NextResponse.json(
      {
        error: `You've used all ${RATE_LIMIT_MAX} messages this hour. Try again in ${Math.ceil(retryAfterSec / 60)} minutes.`,
        remaining: 0,
        resetAt: rateCheck.resetAt,
      },
      {
        status: 429,
        headers: { "Retry-After": retryAfterSec.toString() },
      },
    );
  }

  // --- Validate body ---
  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch (_err) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const message = body.message?.trim();
  if (!message || message.length === 0) {
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  }

  if (message.length > 1000) {
    return NextResponse.json(
      { error: "Message too long (max 1000 characters)" },
      { status: 400 },
    );
  }

  // --- Gemini API key gate ---
  if (!GEMINI_API_KEY || GEMINI_API_KEY === "your_gemini_api_key_here") {
    return NextResponse.json(
      { error: "AI Chat is not configured. Please contact the team." },
      { status: 503 },
    );
  }

  // --- Build conversation history for Gemini ---
  const history: ChatMessage[] = (body.history ?? [])
    .slice(-6) // Keep last 6 messages for context (3 exchanges)
    .map((msg) => ({
      role: msg.role === "user" ? ("user" as const) : ("model" as const),
      parts: [{ text: msg.content }],
    }));

  // --- Call Gemini API ---
  try {
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

    const geminiBody = {
      system_instruction: {
        parts: [{ text: SYSTEM_PROMPT }],
      },
      contents: [...history, { role: "user", parts: [{ text: message }] }],
      generationConfig: {
        temperature: 0.7,
        topP: 0.9,
        maxOutputTokens: 512,
      },
      safetySettings: [
        {
          category: "HARM_CATEGORY_HARASSMENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE",
        },
        {
          category: "HARM_CATEGORY_HATE_SPEECH",
          threshold: "BLOCK_MEDIUM_AND_ABOVE",
        },
        {
          category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE",
        },
        {
          category: "HARM_CATEGORY_DANGEROUS_CONTENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE",
        },
      ],
    };

    const response = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(geminiBody),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error("[AI Chat] Gemini API error:", response.status, errorData);
      return NextResponse.json(
        {
          error: "AI service temporarily unavailable. Please try again later.",
        },
        { status: 502 },
      );
    }

    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };

    const text =
      data.candidates?.[0]?.content?.parts?.[0]?.text ??
      "Sorry, I couldn't generate a response. Please try again.";

    return NextResponse.json({
      text,
      remaining: rateCheck.remaining,
      resetAt: rateCheck.resetAt,
    });
  } catch (error) {
    console.error("[AI Chat] Unexpected error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}

/**
 * GET /api/ai/chat — Check rate limit status (no message sent)
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Sign in to use AI Chat." },
      { status: 401 },
    );
  }

  const docRef = adminDb.collection("chatRateLimits").doc(decoded.uid);
  const doc = await docRef.get();
  const data = doc.data() as { timestamps: number[] } | undefined;

  const now = Date.now();
  const validTimestamps = (data?.timestamps ?? []).filter(
    (t: number) => now - t < RATE_LIMIT_WINDOW_MS,
  );

  return NextResponse.json({
    remaining: RATE_LIMIT_MAX - validTimestamps.length,
    limit: RATE_LIMIT_MAX,
    resetAt:
      validTimestamps.length > 0
        ? Math.min(...validTimestamps) + RATE_LIMIT_WINDOW_MS
        : null,
  });
}

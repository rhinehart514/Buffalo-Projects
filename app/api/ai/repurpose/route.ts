/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access */
import { NextResponse } from "next/server";

const GROQ_API_KEY = process.env["GROQ_API_KEY"];
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export async function POST(request: Request) {
  try {
    if (!GROQ_API_KEY) {
      return NextResponse.json(
        { error: "AI service not configured" },
        { status: 503 }
      );
    }

    const { update, productName } = await request.json();

    if (!update) {
      return NextResponse.json(
        { error: "Update text is required" },
        { status: 400 }
      );
    }

    const systemPrompt = `You are helping a builder repurpose a building update into content for multiple platforms.

Given their update about what they built/learned, create versions for each platform:

1. **twitter**: Max 280 chars. Casual, building-in-public voice. Can use emojis sparingly.
2. **linkedin**: 3-4 short paragraphs. Professional but authentic. Include a lesson or insight.
3. **reddit**: Genuine, no self-promotion tone. Value-first. Written like a helpful community member, not a marketer. Include context about what you're building and what you learned.

Return JSON with keys: twitter, linkedin, reddit. Values are the content strings.`;

    const userPrompt = `${productName ? `Product: ${productName}\n` : ""}Update: ${update}`;

    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.8,
        max_tokens: 2000,
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("Groq API error:", err);
      return NextResponse.json({ error: "AI service error" }, { status: 502 });
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;

    try {
      const parsed = JSON.parse(content);
      return NextResponse.json(parsed);
    } catch {
      return NextResponse.json(
        { error: "Failed to parse AI response", raw: content },
        { status: 500 }
      );
    }
  } catch (err) {
    console.error("Content repurpose error:", err);
    return NextResponse.json(
      { error: "Failed to repurpose content" },
      { status: 500 }
    );
  }
}

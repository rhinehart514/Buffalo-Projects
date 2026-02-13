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

    const { productDescription, audience } = await request.json();

    if (!productDescription) {
      return NextResponse.json(
        { error: "Product description is required" },
        { status: 400 }
      );
    }

    const systemPrompt = `You are a distribution strategist helping early-stage builders find their first users.

Given a product description, identify 30 specific targets — real communities, people, and places where early adopters hang out.

For each target, provide:
- name: The specific community, person, or place
- channel: One of "reddit", "twitter", "linkedin", "discord", "email", "campus", "other"
- platform: The specific subreddit, group name, handle, or location
- reason: Why this target is a good fit (one sentence)

Be SPECIFIC. Not "college students" — specific subreddit names, Discord server names, Twitter accounts, LinkedIn groups, campus organizations. Real, findable targets.

Return JSON array only. No markdown, no explanation.`;

    const userPrompt = `Product: ${productDescription}${audience ? `\nTarget audience: ${audience}` : ""}`;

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
        temperature: 0.7,
        max_tokens: 4000,
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("Groq API error:", err);
      return NextResponse.json(
        { error: "AI service error" },
        { status: 502 }
      );
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;

    try {
      const parsed = JSON.parse(content);
      const targets = Array.isArray(parsed) ? parsed : parsed.targets ?? [];
      return NextResponse.json({ targets });
    } catch {
      return NextResponse.json({ targets: [], raw: content });
    }
  } catch (err) {
    console.error("Target generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate targets" },
      { status: 500 }
    );
  }
}

/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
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

    const { productDescription, targetName, targetContext, channel } =
      await request.json();

    if (!productDescription || !targetName) {
      return NextResponse.json(
        { error: "Product description and target name are required" },
        { status: 400 }
      );
    }

    const systemPrompt = `You are helping a builder write a personalized outreach message.

Rules:
- NOT a pitch. It's a genuine ask for feedback.
- Under 100 words.
- Reference something specific about the target if context is provided.
- Sound human, not corporate.
- End with a clear, low-commitment ask ("Would you try it and tell me what sucks?")
- Match the tone of the channel (casual for Reddit/Discord, slightly more professional for LinkedIn/email)

Return ONLY the message text. No subject line, no explanation.`;

    const userPrompt = `Product: ${productDescription}
Target: ${targetName}
Channel: ${channel ?? "email"}
${targetContext ? `Context about target: ${targetContext}` : ""}`;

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
        max_tokens: 300,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("Groq API error:", err);
      return NextResponse.json({ error: "AI service error" }, { status: 502 });
    }

    const data = await res.json();
    const message = data.choices?.[0]?.message?.content?.trim() ?? "";

    return NextResponse.json({ message });
  } catch (err) {
    console.error("Message generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate message" },
      { status: 500 }
    );
  }
}

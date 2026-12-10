import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const assistantSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(z.object({ role: z.string(), content: z.string() })).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = assistantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Message is required." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        reply: "I can help you route your campus request or find support resources. Please submit a ticket if you need staff assistance.",
      });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const res = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `You are CampusCare AI, a helpful university support assistant. Reply concisely to: "${parsed.data.message}"`,
      });
      return NextResponse.json({ reply: res.text || "How can I help you today?" });
    } catch {
      return NextResponse.json({
        reply: "I'm here to help! You can submit a support ticket or book an appointment from your dashboard.",
      });
    }
  } catch {
    return NextResponse.json({ error: "Assistant request failed." }, { status: 500 });
  }
}

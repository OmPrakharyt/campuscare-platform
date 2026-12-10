import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const analyzeSchema = z.object({
  description: z.string().trim().min(1).max(4000),
});

const SENSITIVE_KEYWORDS = ["counselling", "counseling", "emotional", "health", "harassment", "anxious", "depressed", "stress", "suicide"];

function fallbackAnalyze(text: string) {
  const lower = text.toLowerCase();
  const isSensitive = SENSITIVE_KEYWORDS.some((kw) => lower.includes(kw));
  if (isSensitive) {
    return { category: "counselling", urgency: "High", sensitivity: "High", confidential: true };
  }
  if (lower.includes("wifi") || lower.includes("internet")) {
    return { category: "wifi", urgency: "Medium", sensitivity: "Standard", confidential: false };
  }
  if (lower.includes("hostel") || lower.includes("room") || lower.includes("fan")) {
    return { category: "hostel", urgency: "Medium", sensitivity: "Standard", confidential: false };
  }
  if (lower.includes("fee") || lower.includes("tuition")) {
    return { category: "fee", urgency: "Medium", sensitivity: "Standard", confidential: false };
  }
  return { category: "deadline", urgency: "Medium", sensitivity: "Standard", confidential: false };
}

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = analyzeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Description required." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(fallbackAnalyze(parsed.data.description), { status: 200 });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const res = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Classify this student request into JSON {category, urgency, sensitivity, confidential}: "${parsed.data.description}"`,
        config: { responseMimeType: "application/json", temperature: 0.1 },
      });
      const json = JSON.parse(res.text || "{}");
      const fb = fallbackAnalyze(parsed.data.description);
      const category = String(json.category || fb.category).toLowerCase();
      const confidential = Boolean(json.confidential) || fb.confidential || SENSITIVE_KEYWORDS.some((k) => category.includes(k));
      return NextResponse.json({
        category,
        urgency: json.urgency || fb.urgency,
        sensitivity: confidential ? "High" : json.sensitivity || "Standard",
        confidential,
      });
    } catch {
      return NextResponse.json(fallbackAnalyze(parsed.data.description), { status: 200 });
    }
  } catch {
    return NextResponse.json({ error: "Analysis failed." }, { status: 500 });
  }
}

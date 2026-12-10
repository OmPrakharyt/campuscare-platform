import { GoogleGenAI } from "@google/genai";
import type { AIAnalysisResult, SupportedLanguage } from "@/types/domain";
import { aiAnalysisOutputSchema } from "@/lib/validation/schemas";
import { sanitizeForAIPrompt } from "@/lib/security/access-control";
import { classifyConcernDeterministic } from "@/lib/ai/classifier";

export interface AIProvider {
  name: string;
  analyzeConcern(input: {
    description: string;
    preferredLanguage: SupportedLanguage;
  }): Promise<AIAnalysisResult>;
  chatAssistant(input: {
    message: string;
    language: SupportedLanguage;
    history: Array<{ role: "user" | "assistant"; content: string }>;
  }): Promise<{
    reply: string;
    suggestedCategory?: string;
    shouldOfferSubmission: boolean;
    shouldOfferHumanHandoff: boolean;
    emergencyBanner: boolean;
    provider: "gemini" | "deterministic-fallback";
  }>;
}

const SYSTEM_TRIAGE_PROMPT = `You are CampusCare AI, an empathetic, non-judgmental university student support triage assistant.
Your job is to understand a student's concern in English, Hindi, Odia, or mixed language and return a valid JSON object matching the schema below.

STRICT ETHICAL & SAFETY RULES:
1. NEVER diagnose mental illness, medical conditions, or personality traits.
2. NEVER judge, blame, or scold the student.
3. NEVER invent facts or force a confident category when the input is vague or ambiguous. If uncertain, set category to "Other / Unclassified", confidence < 0.60, clarification_needed=true, and requires_human_review=true.
4. For any mention of bullying, ragging, harassment, discrimination, threats, or physical unsafety: category MUST be "Harassment and Safety", sensitivity_level="safeguarding" (or "critical" if immediate danger), requires_human_review=true.
5. For emotional distress, anxiety, depression, isolation, or counseling requests: category="Mental Wellbeing", sensitivity_level="sensitive" (or "critical" if immediate crisis/self-harm risk), requires_human_review=true.
6. Preserve the student's original meaning. If non-English, provide a brief English summary in translated_summary (clearly treated as a translation summary).

Supported categories (EXACT strings only):
- "Academic Support"
- "Mental Wellbeing"
- "Financial Assistance"
- "Career and Placement"
- "Attendance and Examination"
- "Harassment and Safety"
- "Hostel and Accommodation"
- "Health and Accessibility"
- "Administrative Assistance"
- "Technical Support"
- "Social and Personal Support"
- "Other / Unclassified"

Urgency levels (EXACT strings): "Low", "Medium", "High", "Critical".

Return JSON with keys:
{
  "category": string,
  "subcategory": string,
  "urgency": "Low"|"Medium"|"High"|"Critical",
  "suggested_department": string,
  "suggested_action": string,
  "reason": string,
  "confidence": number (0..1),
  "requires_human_review": boolean,
  "clarification_needed": boolean,
  "clarification_question": string | null,
  "detected_language": "en"|"hi"|"or"|"mixed",
  "translated_summary": string | null,
  "sensitivity_level": "standard"|"sensitive"|"safeguarding"|"critical",
  "matched_signals": string[]
}`;

export class GeminiAIProvider implements AIProvider {
  public name = "gemini";
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model = process.env.GEMINI_MODEL || "gemini-2.5-flash") {
    this.apiKey = apiKey;
    this.model = model;
  }

  async analyzeConcern(input: {
    description: string;
    preferredLanguage: SupportedLanguage;
  }): Promise<AIAnalysisResult> {
    const cleanText = sanitizeForAIPrompt(input.description);
    const deterministic = classifyConcernDeterministic(cleanText, input.preferredLanguage);

    try {
      const ai = new GoogleGenAI({ apiKey: this.apiKey });
      const response = await ai.models.generateContent({
        model: this.model,
        contents: `Preferred UI language: ${input.preferredLanguage}\nStudent concern:\n"""${cleanText}"""`,
        config: {
          systemInstruction: SYSTEM_TRIAGE_PROMPT,
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return deterministic;
      }

      const parsedJson = JSON.parse(rawText);
      const validated = aiAnalysisOutputSchema.safeParse(parsedJson);
      if (!validated.success) {
        // Malformed AI output must never break the app: fall back safely with human review
        return {
          ...deterministic,
          requires_human_review: true,
        };
      }

      const data = validated.data;

      // Safety guardrail: deterministic critical/safeguarding overrides if AI under-prioritizes
      const enforcedUrgency =
        deterministic.urgency === "Critical" ? "Critical" : data.urgency;
      const enforcedCategory =
        deterministic.sensitivity_level === "safeguarding" &&
        data.category !== "Harassment and Safety"
          ? "Harassment and Safety"
          : data.category;
      const enforcedSensitivity =
        enforcedCategory === "Harassment and Safety"
          ? "safeguarding"
          : enforcedUrgency === "Critical"
            ? "critical"
            : enforcedCategory === "Mental Wellbeing" ||
                enforcedCategory === "Health and Accessibility"
              ? "sensitive"
              : data.sensitivity_level;

      const requiresReview =
        data.requires_human_review ||
        data.confidence < 0.72 ||
        enforcedUrgency === "Critical" ||
        enforcedCategory === "Other / Unclassified" ||
        enforcedSensitivity === "safeguarding" ||
        enforcedSensitivity === "sensitive";

      return {
        ...data,
        category: enforcedCategory,
        urgency: enforcedUrgency,
        sensitivity_level: enforcedSensitivity,
        requires_human_review: requiresReview,
        clarification_question: data.clarification_question ?? null,
        translated_summary: data.translated_summary ?? deterministic.translated_summary ?? null,
        provider: "gemini",
        model: this.model,
      };
    } catch {
      return deterministic;
    }
  }

  async chatAssistant(input: {
    message: string;
    language: SupportedLanguage;
    history: Array<{ role: "user" | "assistant"; content: string }>;
  }) {
    const cleanMsg = sanitizeForAIPrompt(input.message);
    const analysis = classifyConcernDeterministic(cleanMsg, input.language);

    try {
      const ai = new GoogleGenAI({ apiKey: this.apiKey });
      const historyPrompt = input.history
        .slice(-6)
        .map((m) => `${m.role === "user" ? "Student" : "CampusCare Assistant"}: ${m.content}`)
        .join("\n");

      const response = await ai.models.generateContent({
        model: this.model,
        contents: `${historyPrompt}\nStudent: ${cleanMsg}`,
        config: {
          systemInstruction: `You are CampusCare Assistant, a warm, supportive campus guidance helper.
Rules:
- Keep responses concise (2-4 short sentences), reassuring, and jargon-free.
- Never pretend to be a licensed therapist or doctor. Never give a clinical diagnosis.
- Help clarify the student's situation, suggest the right campus support team (${analysis.suggested_department}), and invite them to submit a support request or speak with a human coordinator.
- Respond in language preference: ${input.language} (if 'hi', reply warmly in Hindi or easy Hinglish; if 'or', reply warmly in Odia or clear bilingual Odia/English).`,
          temperature: 0.4,
        },
      });

      const replyText = response.text?.trim();
      if (replyText) {
        return {
          reply: replyText,
          suggestedCategory:
            analysis.category === "Other / Unclassified" ? undefined : analysis.category,
          shouldOfferSubmission: analysis.confidence >= 0.6,
          shouldOfferHumanHandoff:
            analysis.requires_human_review || analysis.clarification_needed,
          emergencyBanner: analysis.urgency === "Critical",
          provider: "gemini" as const,
        };
      }
    } catch {
      // Fallback below
    }

    return buildDeterministicAssistantReply(cleanMsg, input.language, analysis);
  }
}

export class DeterministicAIProvider implements AIProvider {
  public name = "deterministic-fallback";

  async analyzeConcern(input: {
    description: string;
    preferredLanguage: SupportedLanguage;
  }): Promise<AIAnalysisResult> {
    return classifyConcernDeterministic(input.description, input.preferredLanguage);
  }

  async chatAssistant(input: {
    message: string;
    language: SupportedLanguage;
    history: Array<{ role: "user" | "assistant"; content: string }>;
  }) {
    const analysis = classifyConcernDeterministic(input.message, input.language);
    return buildDeterministicAssistantReply(input.message, input.language, analysis);
  }
}

function buildDeterministicAssistantReply(
  message: string,
  language: SupportedLanguage,
  analysis: AIAnalysisResult
) {
  if (analysis.urgency === "Critical") {
    return {
      reply:
        "I hear that you are dealing with an urgent safety or crisis situation. Please reach out right now to our 24/7 Campus Safety & Emergency Desk (+91-1800-111-2200) or National Helpline (112 / Tele-MANAS 14416). I can also connect you immediately with an authorized human safeguarding officer or counselor—would you like to submit a priority request now?",
      suggestedCategory: analysis.category,
      shouldOfferSubmission: true,
      shouldOfferHumanHandoff: true,
      emergencyBanner: true,
      provider: "deterministic-fallback" as const,
    };
  }

  if (analysis.clarification_needed || analysis.category === "Other / Unclassified") {
    const reply =
      language === "hi"
        ? "मैं आपकी मदद करने के लिए यहाँ हूँ। आप बिना किसी झिझक के अपने शब्दों में बता सकते हैं—क्या यह पढ़ाई, फीस/स्कॉलरशिप, हॉस्टल, स्वास्थ्य या किसी व्यक्तिगत बात से जुड़ा है? चाहें तो मैं आपको सीधे हमारे ह्यूमन सपोर्ट कोऑर्डिनेटर से भी जोड़ सकता हूँ।"
        : language === "or"
          ? "ମୁଁ ଆପଣଙ୍କୁ ସାହାଯ୍ୟ କରିବା ପାଇଁ ଏଠାରେ ଅଛି। ଦୟାକରି ଟିକେ ବିସ୍ତୃତ ଭାବେ କୁହନ୍ତୁ—ଏହା ପାଠପଢ଼ା, ଛାତ୍ରବୃତ୍ତି, ହଷ୍ଟେଲ, ସ୍ୱାସ୍ଥ୍ୟ କିମ୍ବା ବ୍ୟକ୍ତିଗତ ସହାୟତା ସହ ଜଡ଼ିତ କି? ଆପଣ ଚାହିଁଲେ ମୁଁ ସିଧାସଳଖ ଜଣେ ମାନବ ସହାୟକଙ୍କ ସହ ଯୋଡ଼ିପାରିବି।"
          : "Thank you for reaching out—you don't need to figure out the campus system alone. Could you share a little more about what's happening (for example, classes, fees, hostel, wellbeing, or something else), or would you prefer to connect directly with a human triage coordinator?";

    return {
      reply,
      suggestedCategory: undefined,
      shouldOfferSubmission: true,
      shouldOfferHumanHandoff: true,
      emergencyBanner: false,
      provider: "deterministic-fallback" as const,
    };
  }

  const dept = analysis.suggested_department;
  const reply =
    language === "hi"
      ? `आपकी बात सुनकर लगता है कि ${dept} (${analysis.category}) आपकी सबसे अच्छी मदद कर सकता है। ${analysis.suggested_action}। क्या आप चाहेंगे कि मैं इस विवरण के साथ आपका सपोर्ट रिक्वेस्ट तैयार करूँ?`
      : language === "or"
        ? `ଆପଣଙ୍କ ବିଷୟଟି ${dept} (${analysis.category}) ଦ୍ୱାରା ସହାୟତା ପାଇବା ପାଇଁ ଉପଯୁକ୍ତ ମନେହୁଏ। ${analysis.suggested_action}। ମୁଁ ଏହି ବିବରଣୀ ସହିତ ଆପଣଙ୍କ ସହାୟତା ଅନୁରୋଧ ପଠାଇବାକୁ ସାହାଯ୍ୟ କରିବି କି?`
        : `It sounds like our **${dept}** team (${analysis.category}) is the best fit to support you here. ${analysis.suggested_action}. Would you like me to pre-fill a support request with what you shared, or connect you with a human coordinator?`;

  return {
    reply,
    suggestedCategory: analysis.category,
    shouldOfferSubmission: true,
    shouldOfferHumanHandoff: analysis.requires_human_review,
    emergencyBanner: false,
    provider: "deterministic-fallback" as const,
  };
}

export function getAIProvider(): AIProvider {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    return new GeminiAIProvider(apiKey);
  }
  return new DeterministicAIProvider();
}

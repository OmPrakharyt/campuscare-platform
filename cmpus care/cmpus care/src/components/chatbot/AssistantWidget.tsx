"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  LifeBuoy,
  PhoneCall,
  Send,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type { SupportResource, SupportedLanguage } from "@/types/domain";
import { LANGUAGE_LABELS } from "@/config/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  suggestedCategory?: string;
  shouldOfferSubmission?: boolean;
  shouldOfferHumanHandoff?: boolean;
  emergencyBanner?: boolean;
  resources?: SupportResource[];
}

const STARTER_PROMPTS = [
  "I'm falling behind in math and worried about upcoming exams",
  "My scholarship status is stuck and fees are due soon",
  "I feel overwhelmed and want to talk to a counselor",
  "Someone in hostel is harassing junior students",
];

export function AssistantWorkspace({ defaultLanguage = "en" }: { defaultLanguage?: SupportedLanguage }) {
  const router = useRouter();
  const [language, setLanguage] = useState<SupportedLanguage>(defaultLanguage);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm here to help you find the right campus support. Tell me what's happening in your own words. You don't need to know which department to contact.",
    },
  ]);

  async function sendMessage(textToSend?: string) {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          language,
          history: nextMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            data.reply ??
            "I'm here with you. Would you like me to connect you with a human coordinator?",
          suggestedCategory: data.suggestedCategory,
          shouldOfferSubmission: data.shouldOfferSubmission,
          shouldOfferHumanHandoff: data.shouldOfferHumanHandoff,
          emergencyBanner: data.emergencyBanner,
          resources: data.recommendedResources,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "I'm having trouble connecting right now, but our human support team is always available. You can submit your concern directly below.",
          shouldOfferSubmission: true,
          shouldOfferHumanHandoff: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function prefillGetHelp(lastUserText: string, requestHuman = false) {
    sessionStorage.setItem(
      "campuscare_draft",
      JSON.stringify({
        description: lastUserText,
        preferredLanguage: language,
        studentRequestedHuman: requestHuman,
      })
    );
    router.push("/get-help");
  }

  const lastUserMessage =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
              CampusCare Assistant
            </h1>
            <Badge variant="green">
              <Sparkles className="h-3 w-3" /> Guided Triage
            </Badge>
          </div>
          <p className="text-sm text-[#64748B]">
            A calm guide to campus help—never a replacement for human counselors or medical care.
          </p>
        </div>

        <div className="w-44">
          <Select
            aria-label="Assistant language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
          >
            {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_LABELS[lang]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Starter chips */}
      {messages.length <= 1 && (
        <div className="flex flex-wrap gap-2">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#16A34A] hover:bg-emerald-50/60 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              “{prompt}”
            </button>
          ))}
        </div>
      )}

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div
            className="h-[430px] overflow-y-auto p-5 space-y-4 bg-slate-50/40 dark:bg-slate-950/40"
            aria-live="polite"
          >
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={
                  msg.role === "user" ? "flex justify-end" : "flex items-start gap-3"
                }
              >
                {msg.role === "assistant" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#16A34A] text-white">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}
                <div
                  className={
                    msg.role === "user"
                      ? "max-w-[82%] rounded-2xl rounded-tr-sm bg-[#172554] px-4 py-3 text-sm text-white shadow-sm"
                      : "max-w-[85%] space-y-3 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-[#172033] shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  }
                >
                  <p className="whitespace-pre-line leading-relaxed">{msg.content}</p>

                  {msg.emergencyBanner && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <PhoneCall className="h-3.5 w-3.5 text-[#DC2626]" />
                        Immediate Human & Emergency Support
                      </div>
                      <p className="mt-1">
                        Campus 24/7 Safety: <strong>+91-1800-111-2200</strong> · National Emergency:{" "}
                        <strong>112</strong> · Tele-MANAS Wellbeing: <strong>14416</strong>
                      </p>
                    </div>
                  )}

                  {msg.resources && msg.resources.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Helpful Campus Resources
                      </p>
                      {msg.resources.map((r) => (
                        <div
                          key={r.id}
                          className="rounded-xl bg-slate-50 p-2.5 text-xs dark:bg-slate-800/70"
                        >
                          <p className="font-semibold text-[#172554] dark:text-slate-100">
                            {r.title}
                          </p>
                          <p className="text-slate-600 dark:text-slate-400">
                            {r.office_hours} · {r.location}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {(msg.shouldOfferSubmission || msg.shouldOfferHumanHandoff) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {msg.shouldOfferSubmission && (
                        <Button
                          size="sm"
                          onClick={() => prefillGetHelp(lastUserMessage, false)}
                        >
                          Turn this into a Support Request
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {msg.shouldOfferHumanHandoff && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => prefillGetHelp(lastUserMessage, true)}
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Connect me with a human
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Bot className="h-4 w-4 text-[#16A34A] animate-pulse" />
                <span>CampusCare Assistant is thinking carefully...</span>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Share what's on your mind in your own words..."
              aria-label="Message to CampusCare Assistant"
            />
            <Button type="submit" disabled={loading || !input.trim()}>
              <Send className="h-4 w-4" />
              <span className="sr-only sm:not-sr-only">Send</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <LifeBuoy className="h-4 w-4 text-[#16A34A]" />
          <span>Prefer not to chat? You can submit a confidential or anonymous request anytime.</span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => router.push("/get-help")}>
          Open Request Form
        </Button>
      </div>
    </div>
  );
}

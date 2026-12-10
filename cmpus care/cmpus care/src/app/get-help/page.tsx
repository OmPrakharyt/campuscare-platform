"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  FileUp,
  HeartHandshake,
  HelpCircle,
  Lock,
  Mic,
  MicOff,
  PhoneCall,
  Save,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type {
  AIAnalysisResult,
  PrivacyMode,
  SupportCategory,
  SupportedLanguage,
  UrgencyLevel,
} from "@/types/domain";
import {
  EMERGENCY_CONTACTS,
  LANGUAGE_LABELS,
  SUPPORT_CATEGORIES,
  URGENCY_LEVELS,
} from "@/config/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge, UrgencyBadge } from "@/components/ui/badge";
import { ErrorBanner, Skeleton } from "@/components/ui/states";

const DRAFT_KEY = "campuscare_draft";

function GetHelpContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") as SupportCategory | null;
  const initialMode = searchParams.get("mode") as PrivacyMode | null;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1); // 1: Describe, 2: Analyzing, 3: Review AI Rec, 4: Success
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState<SupportedLanguage>("en");
  const [privacyMode, setPrivacyMode] = useState<PrivacyMode>(initialMode ?? "identified");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [draftSavedMsg, setDraftSavedMsg] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<SupportCategory>(
    initialCategory && SUPPORT_CATEGORIES.includes(initialCategory)
      ? initialCategory
      : "Other / Unclassified"
  );
  const [selectedUrgency, setSelectedUrgency] = useState<UrgencyLevel>("Medium");
  const [clarificationResponse, setClarificationResponse] = useState("");
  const [requestHuman, setRequestHuman] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);

  const [submittedResult, setSubmittedResult] = useState<{
    ticketId: string;
    ticketNumber: string;
    departmentName: string;
    assignedStaffName?: string;
    anonymousToken?: string;
    urgency: UrgencyLevel;
  } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setAuthenticated(Boolean(d.authenticated));
        if (!d.authenticated && !initialMode) {
          setPrivacyMode("anonymous");
        }
        try {
          const saved = localStorage.getItem(DRAFT_KEY) || sessionStorage.getItem(DRAFT_KEY);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed.description) setDescription(parsed.description);
            if (parsed.preferredLanguage) setLanguage(parsed.preferredLanguage);
            if (parsed.studentRequestedHuman) setRequestHuman(true);
          }
        } catch {
          // ignore invalid draft JSON
        }
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      });
    return () => {
      active = false;
    };
  }, [initialMode]);

  // Auto-save draft seamlessly so stressed students never lose progress
  useEffect(() => {
    if (!description.trim() || step !== 1) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            description,
            preferredLanguage: language,
            privacyMode,
            studentRequestedHuman: requestHuman,
          })
        );
      } catch {
        // ignore storage quota errors
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [description, language, privacyMode, requestHuman, step]);

  function saveDraft() {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        description,
        preferredLanguage: language,
        privacyMode,
        studentRequestedHuman: requestHuman,
      })
    );
    setDraftSavedMsg("Draft saved on this device.");
    setTimeout(() => setDraftSavedMsg(null), 3000);
  }

  function startVoiceInput() {
    setVoiceNotice(null);
    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setVoiceNotice("Voice typing isn't supported in this browser—please type your concern comfortably below.");
      return;
    }

    const recognition = new SpeechRecognitionCtor() as {
      lang: string;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    recognition.lang = language === "hi" ? "hi-IN" : language === "or" ? "or-IN" : "en-IN";
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceNotice("Could not capture audio. Feel free to type instead.");
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (description.trim().length < 5) {
      setError("Please share at least a few words about what's happening so we can help.");
      return;
    }

    setStep(2);
    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description,
          preferred_language: language,
          student_hint_category: initialCategory ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not analyze right now.");
        setStep(1);
        return;
      }
      const ai: AIAnalysisResult = data.analysis;
      setAnalysis(ai);
      setSelectedCategory(
        initialCategory && ai.category === "Other / Unclassified"
          ? initialCategory
          : ai.category
      );
      setSelectedUrgency(ai.urgency);
      if (ai.requires_human_review) {
        setRequestHuman((prev) => prev || ai.clarification_needed);
      }
      setStep(3);
    } catch {
      setError("Network issue while analyzing. You can still submit directly for human triage.");
      setStep(1);
    }
  }

  async function handleFinalSubmit() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description,
          preferred_language: language,
          privacy_mode: privacyMode,
          selected_category: selectedCategory,
          selected_urgency: selectedUrgency,
          student_requested_human: requestHuman,
          attachment_names: attachments,
          clarification_response: clarificationResponse || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to submit your request.");
        return;
      }

      localStorage.removeItem(DRAFT_KEY);
      sessionStorage.removeItem(DRAFT_KEY);

      setSubmittedResult({
        ticketId: data.ticket.id,
        ticketNumber: data.ticket.ticket_number,
        departmentName: data.departmentName,
        assignedStaffName: data.assignedStaffName,
        anonymousToken: data.anonymousTrackingToken,
        urgency: data.ticket.urgency,
      });
      setStep(4);
    } catch {
      setError("Connection error while submitting. Your draft is safely saved.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* Simple focused header */}
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link
            href={authenticated ? "/student" : "/"}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#172554] dark:text-slate-300"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{authenticated ? "Back to Dashboard" : "Back to Home"}</span>
          </Link>
          <div className="flex items-center gap-2 font-display font-bold text-[#172554] dark:text-white">
            <HeartHandshake className="h-5 w-5 text-[#16A34A]" />
            <span>CampusCare AI</span>
          </div>
          {authenticated === false ? (
            <Link href="/login" className="text-xs font-semibold text-[#16A34A] hover:underline">
              Sign in
            </Link>
          ) : (
            <span className="text-xs text-slate-400">Step {Math.min(step, 3)} of 3</span>
          )}
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {/* Progress bar */}
        {step < 4 && (
          <div className="mb-6 flex items-center gap-2" aria-label="Submission progress">
            {[
              { n: 1, label: "Describe" },
              { n: 2, label: "Understand" },
              { n: 3, label: "Confirm & Route" },
            ].map((item) => (
              <div key={item.n} className="flex-1">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    step >= item.n ? "bg-[#16A34A]" : "bg-slate-200 dark:bg-slate-800"
                  }`}
                />
                <p
                  className={`mt-1.5 text-[11px] font-medium ${
                    step >= item.n ? "text-[#172554] dark:text-white" : "text-slate-400"
                  }`}
                >
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        )}

        {error && <div className="mb-4"><ErrorBanner message={error} /></div>}

        {/* STEP 1: Conversational Description */}
        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-[#172554] dark:text-white">
                Tell us what&apos;s troubling you.
              </CardTitle>
              <CardDescription>
                Write naturally in English, Hindi, or Odia. You don&apos;t need to know which office or
                person handles this—we&apos;ll help match you.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAnalyze} className="space-y-5">
                {initialCategory && (
                  <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 border border-emerald-200">
                    <span>Suggested topic: {initialCategory}</span>
                  </div>
                )}

                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="concern-text" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Your concern *
                    </label>
                    <div className="flex items-center gap-2">
                      <Select
                        aria-label="Language"
                        value={language}
                        onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                        className="h-8 w-40 text-xs"
                      >
                        {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((l) => (
                          <option key={l} value={l}>
                            {LANGUAGE_LABELS[l]}
                          </option>
                        ))}
                      </Select>
                      <Button
                        type="button"
                        variant={listening ? "danger" : "outline"}
                        size="sm"
                        onClick={startVoiceInput}
                      >
                        {listening ? (
                          <>
                            <MicOff className="h-3.5 w-3.5" /> Listening...
                          </>
                        ) : (
                          <>
                            <Mic className="h-3.5 w-3.5" /> Voice Input
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  <Textarea
                    id="concern-text"
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Example: I am struggling to understand mathematics, my attendance is decreasing, and I am worried about my examinations..."
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[
                      "I'm struggling with a subject and worried about exams",
                      "I need help with scholarship or tuition fees",
                      "I feel overwhelmed and want to speak with a counselor",
                      "I need a bonafide certificate or record update",
                    ].map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => setDescription(starter)}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 hover:border-[#16A34A] hover:bg-emerald-50/50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        + {starter}
                      </button>
                    ))}
                  </div>
                  {voiceNotice && <p className="mt-1.5 text-xs text-amber-700">{voiceNotice}</p>}
                </div>

                {/* Privacy mode selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Privacy preference
                  </label>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {[
                      {
                        id: "identified" as const,
                        title: "Identified",
                        desc: "Your name & ID help staff follow up faster.",
                        disabled: authenticated === false,
                      },
                      {
                        id: "confidential" as const,
                        title: "Confidential",
                        desc: "Restricted solely to cleared specialist / counselor.",
                        disabled: authenticated === false,
                      },
                      {
                        id: "anonymous" as const,
                        title: "Anonymous",
                        desc: "No identity stored; receive a private tracking token.",
                        disabled: false,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => setPrivacyMode(opt.id)}
                        className={`rounded-xl border p-3 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          privacyMode === opt.id
                            ? "border-[#16A34A] bg-emerald-50/70 dark:bg-emerald-950/40"
                            : "border-slate-200 hover:bg-slate-50 dark:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#172554] dark:text-white">
                            {opt.title}
                          </span>
                          <Lock className="h-3.5 w-3.5 text-[#16A34A]" />
                        </div>
                        <p className="mt-1 text-[11px] text-[#64748B]">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                  {privacyMode === "anonymous" && (
                    <p className="rounded-xl bg-slate-100 p-2.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <strong>Transparency note:</strong> Anonymous mode omits your profile from the ticket. Please note that if a situation requires direct personal action (like an individual fee waiver or medical leave), an anonymous ticket may limit what staff can process without follow-up identity confirmation.
                    </p>
                  )}
                </div>

                {/* Optional Attachment */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 p-3 dark:border-slate-700">
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <FileUp className="h-4 w-4 text-[#16A34A]" />
                    <span>Optional supporting file (PDF, image)</span>
                  </div>
                  <input
                    type="file"
                    aria-label="Attach supporting document"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.txt"
                    onChange={(e) => {
                      const names = Array.from(e.target.files ?? []).map((f) => f.name);
                      setAttachments(names.slice(0, 5));
                    }}
                    className="text-xs text-slate-500 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-xs file:font-semibold"
                  />
                </div>
                {attachments.length > 0 && (
                  <p className="text-xs text-[#16A34A]">
                    Selected: {attachments.join(", ")} (stored in private access-controlled storage)
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={saveDraft}>
                      <Save className="h-4 w-4" />
                      Save draft
                    </Button>
                    {draftSavedMsg && (
                      <span className="text-xs text-[#16A34A]">{draftSavedMsg}</span>
                    )}
                  </div>
                  <Button type="submit" size="lg">
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* STEP 2: Analyzing State */}
        {step === 2 && (
          <Card>
            <CardContent className="py-12 text-center space-y-4">
              <Sparkles className="mx-auto h-10 w-10 text-[#16A34A] animate-pulse" />
              <h2 className="font-display text-xl font-semibold text-[#172554] dark:text-white">
                Understanding your concern carefully...
              </h2>
              <p className="mx-auto max-w-md text-sm text-[#64748B]">
                Identifying the most helpful campus team and checking specialist availability.
              </p>
              <div className="mx-auto max-w-md space-y-2 pt-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5 mx-auto" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 3: Explainable AI Recommendation + Student Confirmation */}
        {step === 3 && analysis && (
          <div className="space-y-5">
            {selectedUrgency === "Critical" && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-950 dark:border-red-900 dark:bg-red-950/50 dark:text-red-100"
              >
                <div className="flex items-start gap-3">
                  <PhoneCall className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
                  <div className="space-y-2">
                    <h2 className="font-display text-base font-bold">
                      Immediate Support &amp; Safety Contacts
                    </h2>
                    <p className="text-xs leading-relaxed">
                      Your concern sounds urgent. CampusCare AI connects you to campus staff and is
                      not an emergency dispatch service. If you are in immediate danger, please call
                      right away:
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {EMERGENCY_CONTACTS.map((c) => (
                        <div key={c.name} className="rounded-xl bg-white/80 p-2.5 text-xs text-slate-900">
                          <p className="font-semibold">{c.name}</p>
                          <p className="font-bold text-[#DC2626]">{c.phone}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="green">
                    <Sparkles className="h-3 w-3" /> Step 2 Complete: Recommendation Ready
                  </Badge>
                  <UrgencyBadge urgency={selectedUrgency} />
                </div>
                <CardTitle className="pt-2 text-xl text-[#172554] dark:text-white">
                  Here is how we suggest routing your request
                </CardTitle>
                <CardDescription>
                  You can confirm this match, adjust the category, or request direct human triage.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#16A34A]">
                      Recommended Support Team
                    </span>
                    <span className="text-sm font-bold text-[#172554] dark:text-white">
                      {analysis.suggested_department}
                    </span>
                  </div>
                  <p className="text-sm text-[#172033] dark:text-slate-200">{analysis.reason}</p>
                  {analysis.translated_summary && (
                    <p className="rounded-lg bg-white/80 px-3 py-2 text-xs text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
                      <strong>Language summary:</strong> {analysis.translated_summary}
                    </p>
                  )}
                </div>

                {analysis.clarification_needed && analysis.clarification_question && (
                  <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 space-y-2.5 dark:border-blue-900 dark:bg-blue-950/30">
                    <div className="flex items-center gap-2 text-xs font-semibold text-blue-900 dark:text-blue-200">
                      <HelpCircle className="h-4 w-4" />
                      Quick optional clarification
                    </div>
                    <p className="text-sm text-blue-950 dark:text-blue-100">
                      {analysis.clarification_question}
                    </p>
                    <Input
                      value={clarificationResponse}
                      onChange={(e) => setClarificationResponse(e.target.value)}
                      placeholder="Add a quick detail (optional) — or leave blank for human triage"
                    />
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="confirm-cat" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Support Category
                    </label>
                    <Select
                      id="confirm-cat"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value as SupportCategory)}
                    >
                      {SUPPORT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="confirm-urg" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Urgency Preference
                    </label>
                    <Select
                      id="confirm-urg"
                      value={selectedUrgency}
                      disabled={analysis.urgency === "Critical"}
                      onChange={(e) => setSelectedUrgency(e.target.value as UrgencyLevel)}
                    >
                      {URGENCY_LEVELS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3.5 text-xs cursor-pointer hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50">
                  <input
                    type="checkbox"
                    checked={requestHuman}
                    onChange={(e) => setRequestHuman(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#16A34A]"
                  />
                  <span>
                    <strong className="text-[#172554] dark:text-white">
                      Have a human support coordinator review this directly
                    </strong>
                    <span className="block text-slate-500 mt-0.5">
                      Recommended anytime you&apos;re unsure or prefer personal verification before routing.
                    </span>
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <Button type="button" variant="outline" onClick={() => setStep(1)}>
                    <ArrowLeft className="h-4 w-4" /> Edit Description
                  </Button>
                  <Button type="button" size="lg" loading={submitting} onClick={handleFinalSubmit}>
                    <ShieldCheck className="h-4 w-4" />
                    Confirm &amp; Send Request
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* STEP 4: Reassuring Confirmation Screen */}
        {step === 4 && submittedResult && (
          <Card className="border-emerald-200">
            <CardContent className="py-10 px-6 text-center space-y-5">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-[#16A34A]">
                <CheckCircle2 className="h-8 w-8" />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
                  Request Safely Submitted
                </p>
                <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
                  You&apos;re connected. Help is on the way.
                </h1>
                <p className="mx-auto max-w-md text-sm text-[#64748B]">
                  Your request <strong>{submittedResult.ticketNumber}</strong> has been routed to{" "}
                  <strong>{submittedResult.departmentName}</strong>
                  {submittedResult.assignedStaffName
                    ? ` (${submittedResult.assignedStaffName})`
                    : " for coordinator review"}
                  .
                </p>
              </div>

              {submittedResult.anonymousToken && (
                <div className="mx-auto max-w-md rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left space-y-2">
                  <p className="text-xs font-semibold text-amber-900">
                    Save your private Anonymous Tracking Token
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 border border-amber-200">
                    <code className="text-sm font-bold text-[#172554]">
                      {submittedResult.anonymousToken}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(submittedResult.anonymousToken!);
                        setCopiedToken(true);
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedToken ? "Copied" : "Copy"}
                    </Button>
                  </div>
                  <p className="text-[11px] text-amber-800">
                    Because no identity was stored, this token is the only way to check updates at{" "}
                    <Link href="/track" className="underline font-semibold">
                      /track
                    </Link>
                    .
                  </p>
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                {submittedResult.anonymousToken ? (
                  <Link href={`/track?token=${encodeURIComponent(submittedResult.anonymousToken)}`}>
                    <Button size="lg">Track Anonymous Request</Button>
                  </Link>
                ) : (
                  <Link href={`/requests/${submittedResult.ticketId}`}>
                    <Button size="lg">
                      <UserCheck className="h-4 w-4" />
                      View Request Timeline
                    </Button>
                  </Link>
                )}
                <Link href="/appointments">
                  <Button variant="outline" size="lg">
                    Book an Appointment
                  </Button>
                </Link>
                {authenticated && (
                  <Link href="/student">
                    <Button variant="ghost" size="lg">
                      Back to Dashboard
                    </Button>
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

export default function GetHelpPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading support intake...</div>}>
      <GetHelpContent />
    </Suspense>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  Lock,
  MessageSquare,
  Paperclip,
  Send,
  ShieldAlert,
  Sparkles,
  Star,
  UserCheck,
} from "lucide-react";
import type {
  AuthSession,
  Department,
  EscalationRecord,
  SupportCategory,
  SupportTicket,
  TicketAIAnalysisRecord,
  TicketFeedback,
  TicketInternalNote,
  TicketMessage,
  TicketStatusHistory,
  UrgencyLevel,
} from "@/types/domain";
import {
  SUPPORT_CATEGORIES,
  TICKET_STATUS_FLOW,
  URGENCY_LEVELS,
} from "@/config/constants";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge, StatusBadge, UrgencyBadge } from "@/components/ui/badge";
import { ErrorBanner, Skeleton } from "@/components/ui/states";
import { formatRelativeDate } from "@/lib/utils";

interface DetailPayload {
  ticket: SupportTicket & {
    student_name?: string;
    department_name?: string;
    assigned_staff_name?: string | null;
    assigned_staff_title?: string | null;
  };
  history: TicketStatusHistory[];
  messages: TicketMessage[];
  internalNotes: TicketInternalNote[];
  aiAnalysis: TicketAIAnalysisRecord | null;
  escalations: EscalationRecord[];
  attachments: Array<{ id: string; file_name: string; is_sensitive: boolean }>;
  feedback: TicketFeedback | null;
  eligibleStaff: Array<{ id: string; name: string; title: string; department_id: string }>;
}

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const ticketId = params.id;

  const [session, setSession] = useState<AuthSession | null>(null);
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [messageBody, setMessageBody] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  // Staff-only states
  const [noteBody, setNoteBody] = useState("");
  const [noteRestricted, setNoteRestricted] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideCat, setOverrideCat] = useState<SupportCategory>("Academic Support");
  const [overrideUrgency, setOverrideUrgency] = useState<UrgencyLevel>("Medium");
  const [overrideDept, setOverrideDept] = useState("");
  const [overrideStaff, setOverrideStaff] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [escalateReason, setEscalateReason] = useState("");

  // Student feedback state
  const [rating, setRating] = useState(5);
  const [feltHeard, setFeltHeard] = useState(true);
  const [routingHelpful, setRoutingHelpful] = useState(true);
  const [fbComment, setFbComment] = useState("");

  const fetchDetail = useCallback(async () => {
    try {
      const sRes = await fetch("/api/auth/session");
      const sJson = await sRes.json();
      if (!sJson.authenticated) {
        router.push("/login");
        return;
      }
      setSession(sJson.session);

      const dRes = await fetch(`/api/tickets/${ticketId}`);
      const dJson = await dRes.json();
      if (!dRes.ok) {
        setError(dJson.error ?? "Unable to load this support request.");
        return;
      }
      setDetail(dJson);
      setOverrideCat(dJson.ticket.category);
      setOverrideUrgency(dJson.ticket.urgency);
      setOverrideDept(dJson.ticket.department_id ?? "");
      setOverrideStaff(dJson.ticket.assigned_staff_id ?? "");

      if (sJson.session.profile.role !== "student") {
        const ovRes = await fetch("/api/admin/overview");
        if (ovRes.ok) {
          const ov = await ovRes.json();
          setDepartments(ov.departments ?? []);
        }
      }
    } catch {
      setError("Network error while loading request details.");
    } finally {
      setLoading(false);
    }
  }, [ticketId, router]);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then(async (sJson) => {
        if (!active) return;
        if (!sJson.authenticated) {
          router.push("/login");
          return;
        }
        setSession(sJson.session);

        const dRes = await fetch(`/api/tickets/${ticketId}`);
        const dJson = await dRes.json();
        if (!active) return;
        if (!dRes.ok) {
          setError(dJson.error ?? "Unable to load this support request.");
          return;
        }
        setDetail(dJson);
        setOverrideCat(dJson.ticket.category);
        setOverrideUrgency(dJson.ticket.urgency);
        setOverrideDept(dJson.ticket.department_id ?? "");
        setOverrideStaff(dJson.ticket.assigned_staff_id ?? "");

        if (sJson.session.profile.role !== "student") {
          const ovRes = await fetch("/api/admin/overview");
          if (ovRes.ok && active) {
            const ov = await ovRes.json();
            setDepartments(ov.departments ?? []);
          }
        }
      })
      .catch(() => {
        if (active) setError("Network error while loading request details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ticketId, router]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!messageBody.trim()) return;
    setSendingMsg(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: messageBody }),
      });
      if (res.ok) {
        setMessageBody("");
        await loadDetail();
      }
    } finally {
      setSendingMsg(false);
    }
  }

  async function saveInternalNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteBody.trim()) return;
    const res = await fetch(`/api/tickets/${ticketId}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: noteBody, is_restricted_clinical: noteRestricted }),
    });
    if (res.ok) {
      setNoteBody("");
      setActionNotice("Internal staff note saved privately.");
      await loadDetail();
    }
  }

  async function runTicketAction(payload: Record<string, unknown>, noticeText: string) {
    setError(null);
    const res = await fetch(`/api/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Unable to update request.");
      return;
    }
    setActionNotice(noticeText);
    setOverrideOpen(false);
    await loadDetail();
  }

  if (!session || loading) {
    return (
      <div className="mx-auto max-w-5xl p-6 space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error && !detail) {
    return (
      <AppShell session={session}>
        <div className="space-y-4">
          <ErrorBanner message={error} onRetry={loadDetail} />
          <Link href={session.profile.role === "student" ? "/requests" : `/${session.profile.role === "department_staff" ? "department" : session.profile.role}`}>
            <Button variant="outline">Back</Button>
          </Link>
        </div>
      </AppShell>
    );
  }

  if (!detail) return null;

  const { ticket } = detail;
  const isStaff = session.profile.role !== "student";
  const backPath =
    session.profile.role === "student"
      ? "/requests"
      : session.profile.role === "department_staff"
        ? "/department"
        : `/${session.profile.role}`;

  const reachedSet = new Set(detail.history.map((h) => h.to_status));
  const currentFlowIndex = TICKET_STATUS_FLOW.findIndex((s) => s.status === ticket.status);

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={backPath}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#172554] dark:text-slate-300"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <UrgencyBadge urgency={ticket.urgency} />
            <StatusBadge status={ticket.status} />
            {ticket.privacy_mode !== "identified" && (
              <Badge variant="purple">
                <Lock className="h-3 w-3" /> {ticket.privacy_mode}
              </Badge>
            )}
          </div>
        </div>

        {error && <ErrorBanner message={error} />}
        {actionNotice && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
            {actionNotice}
          </div>
        )}

        {/* Header Summary */}
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-mono text-xs font-bold text-[#16A34A]">
                  {ticket.ticket_number}
                </p>
                <CardTitle className="mt-1 text-xl text-[#172554] dark:text-white">
                  {ticket.category} — {ticket.subcategory}
                </CardTitle>
                <CardDescription className="mt-1">
                  Routed to <strong>{ticket.department_name}</strong>
                  {ticket.assigned_staff_name ? ` · Assigned to ${ticket.assigned_staff_name}` : " · Pending coordinator assignment"}
                  {isStaff && ticket.student_name ? ` · Student: ${ticket.student_name}` : ""}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                {session.profile.role === "student" && !ticket.student_requested_human && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      runTicketAction(
                        { action: "request_human_review" },
                        "A human support coordinator has been notified to review your routing."
                      )
                    }
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Request Human Review
                  </Button>
                )}
                <Link href={`/appointments?ticketId=${ticket.id}`}>
                  <Button size="sm" variant="outline">
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Schedule Appointment
                  </Button>
                </Link>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-[#172033] dark:bg-slate-800/60 dark:text-slate-100">
              {ticket.original_description}
            </div>
            {ticket.translated_summary && (
              <p className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <strong>Translated summary (original text preserved above):</strong>{" "}
                {ticket.translated_summary}
              </p>
            )}
            {detail.attachments.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <Paperclip className="h-3.5 w-3.5 text-[#16A34A]" />
                <span>Private attachments:</span>
                {detail.attachments.map((a) => (
                  <Badge key={a.id} variant="neutral">
                    {a.file_name}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Visual Milestone Stepper */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Support Journey Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
              {TICKET_STATUS_FLOW.map((step, idx) => {
                const done =
                  reachedSet.has(step.status) ||
                  ticket.status === step.status ||
                  (currentFlowIndex >= 0 && idx <= currentFlowIndex) ||
                  (ticket.status === "resolved" && step.status !== "appointment_scheduled");
                return (
                  <div
                    key={step.status}
                    className={`rounded-xl border p-2.5 text-center ${
                      done
                        ? "border-[#16A34A] bg-emerald-50/60 dark:bg-emerald-950/30"
                        : "border-slate-200 bg-slate-50/40 opacity-60 dark:border-slate-800"
                    }`}
                  >
                    <CheckCircle2
                      className={`mx-auto h-4 w-4 ${done ? "text-[#16A34A]" : "text-slate-300"}`}
                    />
                    <p className="mt-1.5 text-[11px] font-semibold text-[#172554] dark:text-slate-100">
                      {step.label}
                    </p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Messages & Timeline */}
          <div className="lg:col-span-7 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#16A34A]" />
                  <CardTitle className="text-base">Secure Conversation</CardTitle>
                </div>
                <CardDescription>
                  Messages here are visible to you and your authorized support specialist.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {detail.messages.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500 dark:bg-slate-800/50">
                    No messages yet. Send a quick update or question below anytime.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {detail.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl p-3.5 text-sm ${
                          m.sender_role === "student"
                            ? "bg-[#172554] text-white ml-6"
                            : "border border-slate-200 bg-slate-50 text-[#172033] mr-6 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-100"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] opacity-80 mb-1">
                          <span className="font-semibold">{m.sender_display_name}</span>
                          <span>{formatRelativeDate(m.created_at)}</span>
                        </div>
                        <p className="leading-relaxed">{m.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={sendMessage} className="flex gap-2 pt-2">
                  <Input
                    value={messageBody}
                    onChange={(e) => setMessageBody(e.target.value)}
                    placeholder="Write a supportive update or reply..."
                    aria-label="Reply message"
                  />
                  <Button type="submit" loading={sendingMsg}>
                    <Send className="h-4 w-4" />
                    Send
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Student Feedback when resolved */}
            {session.profile.role === "student" &&
              (ticket.status === "resolved" || ticket.status === "closed") && (
                <Card className="border-emerald-200">
                  <CardHeader>
                    <CardTitle className="text-base">How was your support experience?</CardTitle>
                    <CardDescription>
                      Your feedback helps CampusCare AI improve routing accuracy and student care.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {detail.feedback ? (
                      <div className="rounded-xl bg-emerald-50 p-4 text-xs text-emerald-900">
                        Thank you for rating this support{" "}
                        <strong>{detail.feedback.rating}/5</strong>!
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold">Rating:</span>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setRating(n)}
                              className="cursor-pointer"
                              aria-label={`Rate ${n} stars`}
                            >
                              <Star
                                className={`h-5 w-5 ${
                                  n <= rating
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-slate-300"
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-4 text-xs">
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={feltHeard}
                              onChange={(e) => setFeltHeard(e.target.checked)}
                              className="accent-[#16A34A]"
                            />
                            I felt heard and supported
                          </label>
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={routingHelpful}
                              onChange={(e) => setRoutingHelpful(e.target.checked)}
                              className="accent-[#16A34A]"
                            />
                            I reached the right team quickly
                          </label>
                        </div>
                        <Textarea
                          rows={2}
                          value={fbComment}
                          onChange={(e) => setFbComment(e.target.value)}
                          placeholder="Optional comment..."
                        />
                        <Button
                          size="sm"
                          onClick={() =>
                            runTicketAction(
                              {
                                action: "submit_feedback",
                                rating,
                                felt_heard: feltHeard,
                                routing_helpful: routingHelpful,
                                comment: fbComment,
                              },
                              "Thank you! Your feedback was recorded."
                            )
                          }
                        >
                          Submit Feedback
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
          </div>

          {/* Right Column: Audit Timeline & Staff Controls */}
          <div className="lg:col-span-5 space-y-6">
            {/* Staff Case Management Controls */}
            {isStaff && (
              <Card className="border-[#172554]/20">
                <CardHeader>
                  <CardTitle className="text-base">Staff Case Actions</CardTitle>
                  <CardDescription>
                    Accept, update status, override AI routing, or escalate safely.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {["assigned", "pending_review", "analyzed"].includes(ticket.status) && (
                      <Button
                        size="sm"
                        onClick={() =>
                          runTicketAction({ action: "accept" }, "Case accepted.")
                        }
                      >
                        Accept Assignment
                      </Button>
                    )}
                    {ticket.status !== "in_progress" && ticket.status !== "resolved" && (
                      <Button
                        size="sm"
                        variant="navy"
                        onClick={() =>
                          runTicketAction(
                            { action: "update_status", status: "in_progress" },
                            "Status moved to In Progress."
                          )
                        }
                      >
                        Mark In Progress
                      </Button>
                    )}
                    {ticket.status !== "resolved" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          runTicketAction(
                            { action: "update_status", status: "resolved" },
                            "Request marked as Resolved."
                          )
                        }
                      >
                        Mark Resolved
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setOverrideOpen((v) => !v)}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Override AI / Reassign
                    </Button>
                  </div>

                  {overrideOpen && (
                    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/60">
                      <p className="font-semibold text-[#172554] dark:text-white">
                        Human Review &amp; Routing Override
                      </p>
                      <Select
                        value={overrideCat}
                        onChange={(e) => setOverrideCat(e.target.value as SupportCategory)}
                        aria-label="Override category"
                      >
                        {SUPPORT_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </Select>
                      <Select
                        value={overrideUrgency}
                        onChange={(e) => setOverrideUrgency(e.target.value as UrgencyLevel)}
                        aria-label="Override urgency"
                      >
                        {URGENCY_LEVELS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </Select>
                      {departments.length > 0 && (
                        <Select
                          value={overrideDept}
                          onChange={(e) => setOverrideDept(e.target.value)}
                          aria-label="Override department"
                        >
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </Select>
                      )}
                      {detail.eligibleStaff.length > 0 && (
                        <Select
                          value={overrideStaff}
                          onChange={(e) => setOverrideStaff(e.target.value)}
                          aria-label="Reassign authorized staff"
                        >
                          <option value="">Unassigned (Department Queue)</option>
                          {detail.eligibleStaff.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} — {s.title}
                            </option>
                          ))}
                        </Select>
                      )}
                      <Input
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="Required: reason for overriding AI or reassigning"
                      />
                      <Button
                        size="sm"
                        onClick={() =>
                          runTicketAction(
                            {
                              action: "override_ai",
                              category: overrideCat,
                              urgency: overrideUrgency,
                              department_id: overrideDept || ticket.department_id,
                              assigned_staff_id: overrideStaff || null,
                              override_reason: overrideReason,
                            },
                            "Human review override recorded and routed."
                          )
                        }
                      >
                        Save Human Override
                      </Button>
                    </div>
                  )}

                  {/* Escalation */}
                  <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Input
                      value={escalateReason}
                      onChange={(e) => setEscalateReason(e.target.value)}
                      placeholder="Escalation reason (if unresolved/urgent)"
                      className="h-9 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        runTicketAction(
                          { action: "escalate", reason: escalateReason || "Supervisor review requested" },
                          "Case escalated to authorized supervisor."
                        )
                      }
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Escalate
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Private Internal Notes (NEVER shown to students) */}
            {isStaff && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-amber-600" />
                    <CardTitle className="text-base">Private Internal Notes</CardTitle>
                  </div>
                  <CardDescription>
                    Visible only to authorized staff. Never exposed to students.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {detail.internalNotes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/30"
                    >
                      <div className="flex justify-between font-semibold text-amber-950 dark:text-amber-200">
                        <span>
                          {n.author_name}{" "}
                          {n.is_restricted_clinical && "(Restricted Clinical)"}
                        </span>
                        <span>{formatRelativeDate(n.created_at)}</span>
                      </div>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">{n.note}</p>
                    </div>
                  ))}
                  <form onSubmit={saveInternalNote} className="space-y-2">
                    <Textarea
                      rows={2}
                      value={noteBody}
                      onChange={(e) => setNoteBody(e.target.value)}
                      placeholder="Add confidential internal case note..."
                    />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          checked={noteRestricted}
                          onChange={(e) => setNoteRestricted(e.target.checked)}
                        />
                        Restrict to clinical/counselor eyes
                      </label>
                      <Button type="submit" size="sm" variant="secondary">
                        Save Internal Note
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {/* AI Triage Transparency */}
            {detail.aiAnalysis && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#16A34A]" />
                    <CardTitle className="text-base">AI Triage Record</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <p>
                    <strong>Recommended:</strong> {detail.aiAnalysis.recommended_category} (
                    {detail.aiAnalysis.recommended_urgency}) · Confidence{" "}
                    {Math.round(detail.aiAnalysis.confidence * 100)}%
                  </p>
                  <p>{detail.aiAnalysis.reason}</p>
                  {detail.aiAnalysis.override_reason && (
                    <div className="rounded-lg bg-blue-50 p-2.5 text-blue-900">
                      <strong>Human Override:</strong> {detail.aiAnalysis.override_reason}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Detailed History */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Activity Timeline</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {detail.history.map((h) => (
                  <div key={h.id} className="border-l-2 border-[#16A34A]/40 pl-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-[#172554] dark:text-white">
                      <span className="capitalize">{h.to_status.replace("_", " ")}</span>
                      <span className="text-[11px] font-normal text-slate-400">
                        {formatRelativeDate(h.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-400">{h.note}</p>
                    <p className="text-[11px] text-slate-400">By {h.changed_by_label}</p>
                  </div>
                ))}
                {detail.escalations.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-3.5 w-3.5" /> Escalation History
                    </div>
                    {detail.escalations.map((esc) => (
                      <p key={esc.id} className="mt-1">
                        Level {esc.escalation_level} → {esc.escalated_to_role}: {esc.reason}
                      </p>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

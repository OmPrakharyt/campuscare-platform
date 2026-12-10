"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  Search,
  UserCheck,
} from "lucide-react";
import type { Appointment, AuthSession, SupportTicket } from "@/types/domain";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge, StatusBadge, UrgencyBadge } from "@/components/ui/badge";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/states";
import { formatRelativeDate } from "@/lib/utils";

interface EnrichedTicket extends SupportTicket {
  student_name?: string;
  department_name?: string;
  assigned_staff_name?: string | null;
}

export function StaffQueueBoard({
  session,
  heading,
  subtitle,
  confidentialNotice,
}: {
  session: AuthSession;
  heading: string;
  subtitle: string;
  confidentialNotice?: string;
}) {
  const [tickets, setTickets] = useState<EnrichedTicket[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [tab, setTab] = useState<"all" | "pending" | "active" | "priority">("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const fetchQueue = useCallback(async () => {
    try {
      const [tRes, aRes] = await Promise.all([
        fetch("/api/tickets"),
        fetch("/api/appointments"),
      ]);
      const tJson = await tRes.json();
      const aJson = await aRes.json();
      if (!tRes.ok) {
        setError(tJson.error ?? "Failed to load queue.");
        return;
      }
      setTickets(tJson.tickets ?? []);
      setAppointments(aJson.appointments ?? []);
    } catch {
      setError("Network error while loading cases.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchQueue();
  }, [fetchQueue]);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/tickets"), fetch("/api/appointments")])
      .then(async ([tRes, aRes]) => {
        const [tJson, aJson] = await Promise.all([tRes.json(), aRes.json()]);
        if (!active) return;
        if (!tRes.ok) {
          setError(tJson.error ?? "Failed to load queue.");
          return;
        }
        setTickets(tJson.tickets ?? []);
        setAppointments(aJson.appointments ?? []);
      })
      .catch(() => {
        if (active) setError("Network error while loading cases.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function acceptCase(ticketId: string) {
    setActionMsg(null);
    const res = await fetch(`/api/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "accept" }),
    });
    if (res.ok) {
      setActionMsg("Case accepted and student notified.");
      await loadData();
    }
  }

  const pendingAcceptance = tickets.filter((t) =>
    ["assigned", "pending_review", "analyzed"].includes(t.status)
  );
  const priorityCases = tickets.filter(
    (t) =>
      (t.urgency === "Critical" || t.urgency === "High" || t.status === "escalated") &&
      !["resolved", "closed"].includes(t.status)
  );
  const activeCases = tickets.filter(
    (t) => !["resolved", "closed"].includes(t.status)
  );
  const upcomingAppts = appointments.filter(
    (a) => a.status === "scheduled" || a.status === "rescheduled"
  );

  const filtered = tickets.filter((t) => {
    if (tab === "pending" && !["assigned", "pending_review", "analyzed"].includes(t.status)) {
      return false;
    }
    if (tab === "active" && ["resolved", "closed"].includes(t.status)) return false;
    if (
      tab === "priority" &&
      !((t.urgency === "Critical" || t.urgency === "High" || t.status === "escalated") &&
        !["resolved", "closed"].includes(t.status))
    ) {
      return false;
    }
    if (
      q.trim() &&
      !t.ticket_number.toLowerCase().includes(q.toLowerCase()) &&
      !t.original_description.toLowerCase().includes(q.toLowerCase()) &&
      !(t.student_name ?? "").toLowerCase().includes(q.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const activeCount = session.staffProfile?.current_active_cases ?? activeCases.length;
  const maxCases = session.staffProfile?.max_active_cases ?? 12;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
            {heading}
          </h1>
          <p className="text-sm text-[#64748B]">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
          <UserCheck className="h-4 w-4 text-[#16A34A]" />
          <span>
            Active Workload:{" "}
            <strong className="text-[#172554] dark:text-white">
              {activeCount} / {maxCases}
            </strong>
          </span>
        </div>
      </div>

      {confidentialNotice && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/30 dark:text-indigo-200">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <span>{confidentialNotice}</span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[#64748B]">Authorized Queue</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#172554] dark:text-white">
              {tickets.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[#64748B]">Pending Acceptance</p>
            <p className="mt-1 font-display text-2xl font-bold text-amber-600">
              {pendingAcceptance.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[#64748B]">Priority / Escalated</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#DC2626]">
              {priorityCases.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-[#64748B]">Upcoming Sessions</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#16A34A]">
              {upcomingAppts.length}
            </p>
          </CardContent>
        </Card>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {actionMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
          {actionMsg}
        </div>
      )}

      {/* Controls */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {[
              { id: "all" as const, label: "All Cases" },
              { id: "pending" as const, label: `Pending (${pendingAcceptance.length})` },
              { id: "priority" as const, label: `Priority (${priorityCases.length})` },
              { id: "active" as const, label: "Open" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  tab === item.id
                    ? "bg-white text-[#172554] shadow-sm dark:bg-slate-900 dark:text-white"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative md:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search ticket ID, student, keyword..."
              className="pl-9"
              aria-label="Search assigned cases"
            />
          </div>
        </CardContent>
      </Card>

      {/* Case List */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-3">
          {loading ? (
            <Skeleton className="h-44 w-full" />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No cases in this view"
              description="Everything in this queue has been handled or no requests match your search."
            />
          ) : (
            filtered.map((t) => (
              <Card key={t.id} className="hover:border-[#16A34A]/60 transition-colors">
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#172554] dark:text-blue-300">
                        {t.ticket_number}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {t.student_name ?? "Student"}
                      </span>
                      <Badge variant="neutral">{t.category}</Badge>
                      {t.detected_language !== "en" && (
                        <Badge variant="blue">{t.detected_language.toUpperCase()}</Badge>
                      )}
                      {t.requires_human_review && !t.human_reviewed && (
                        <Badge variant="amber">
                          <AlertTriangle className="h-3 w-3" /> Needs Human Review
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <UrgencyBadge urgency={t.urgency} />
                      <StatusBadge status={t.status} />
                    </div>
                  </div>

                  <p className="text-sm text-[#172033] dark:text-slate-200 line-clamp-2">
                    {t.original_description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Updated {formatRelativeDate(t.updated_at)}
                    </span>
                    <div className="flex items-center gap-2">
                      {["assigned", "pending_review", "analyzed"].includes(t.status) && (
                        <Button size="sm" onClick={() => acceptCase(t.id)}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                        </Button>
                      )}
                      <Link href={`/requests/${t.id}`}>
                        <Button size="sm" variant="outline">
                          Open Case
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#16A34A]" />
                <CardTitle className="text-base">Upcoming Sessions</CardTitle>
              </div>
              <CardDescription>Your scheduled student consultations.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {upcomingAppts.length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming sessions booked.</p>
              ) : (
                upcomingAppts.slice(0, 4).map((a) => (
                  <div key={a.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <p className="font-semibold text-[#172554] dark:text-white">
                      {new Date(a.scheduled_start).toLocaleString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    <p className="text-slate-500 mt-0.5">{a.location_or_link}</p>
                  </div>
                ))
              )}
              <Link href="/appointments" className="block pt-1">
                <Button variant="outline" size="sm" className="w-full">
                  Manage Appointments
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

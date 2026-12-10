"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, PlusCircle, Search } from "lucide-react";
import type { AuthSession, SupportTicket } from "@/types/domain";
import { SUPPORT_CATEGORIES } from "@/config/constants";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge, UrgencyBadge } from "@/components/ui/badge";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/states";
import { formatRelativeDate } from "@/lib/utils";

type EnrichedTicket = SupportTicket & {
  department_name?: string;
  assigned_staff_name?: string | null;
};

export default function MyRequestsPage() {
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [tickets, setTickets] = useState<EnrichedTicket[]>([]);
  const [tab, setTab] = useState<"all" | "active" | "completed">("all");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    try {
      const sRes = await fetch("/api/auth/session");
      const sJson = await sRes.json();
      if (!sJson.authenticated) {
        router.push("/login");
        return;
      }
      setSession(sJson.session);

      const tRes = await fetch("/api/tickets");
      const tJson = await tRes.json();
      if (!tRes.ok) {
        setError(tJson.error ?? "Unable to load requests.");
        return;
      }
      setTickets(tJson.tickets ?? []);
    } catch {
      setError("Network error while loading requests.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((sJson) => {
        if (!active) return null;
        if (!sJson.authenticated) {
          router.push("/login");
          return null;
        }
        setSession(sJson.session);
        return fetch("/api/tickets").then((r) => r.json().then((j) => ({ ok: r.ok, j })));
      })
      .then((res) => {
        if (!active || !res) return;
        if (!res.ok) setError(res.j.error ?? "Unable to load requests.");
        else setTickets(res.j.tickets ?? []);
      })
      .catch(() => {
        if (active) setError("Network error while loading requests.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const filtered = tickets.filter((t) => {
    const isCompleted = t.status === "resolved" || t.status === "closed";
    if (tab === "active" && isCompleted) return false;
    if (tab === "completed" && !isCompleted) return false;
    if (category !== "all" && t.category !== category) return false;
    if (
      query.trim() &&
      !t.ticket_number.toLowerCase().includes(query.toLowerCase()) &&
      !t.original_description.toLowerCase().includes(query.toLowerCase()) &&
      !t.category.toLowerCase().includes(query.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  if (!session) {
    return (
      <div className="mx-auto max-w-5xl p-6 space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
              My Support Requests
            </h1>
            <p className="text-sm text-[#64748B]">
              Track status, communicate with your assigned team, and review past support.
            </p>
          </div>
          <Link href="/get-help">
            <Button>
              <PlusCircle className="h-4 w-4" />
              New Support Request
            </Button>
          </Link>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(["all", "active", "completed"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize cursor-pointer transition-colors ${
                    tab === key
                      ? "bg-white text-[#172554] shadow-sm dark:bg-slate-900 dark:text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>

            <div className="flex flex-1 flex-col gap-2 sm:flex-row md:max-w-lg">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by ID, topic, or keywords..."
                  className="pl-9"
                  aria-label="Search requests"
                />
              </div>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Filter by category"
                className="sm:w-52"
              >
                <option value="all">All Categories</option>
                {SUPPORT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
          </CardContent>
        </Card>

        {error && <ErrorBanner message={error} onRetry={load} />}

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching support requests"
            description="Try adjusting your search or filter, or start a new request whenever you need help."
            actionLabel="Get Help"
            onAction={() => router.push("/get-help")}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((t) => (
              <Link
                key={t.id}
                href={`/requests/${t.id}`}
                className="block rounded-2xl border border-slate-200/80 bg-white p-5 transition-all hover:border-[#16A34A] hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#172554] dark:text-blue-300">
                      {t.ticket_number}
                    </span>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t.category}
                    </span>
                    <span className="text-xs text-slate-400">· {t.subcategory}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <UrgencyBadge urgency={t.urgency} />
                    <StatusBadge status={t.status} />
                  </div>
                </div>

                <p className="mt-2.5 line-clamp-2 text-sm text-[#172033] dark:text-slate-200">
                  {t.original_description}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                  <span>
                    Team: <strong className="text-slate-700 dark:text-slate-300">{t.department_name}</strong>
                    {t.assigned_staff_name ? ` (${t.assigned_staff_name})` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#16A34A]">
                    Updated {formatRelativeDate(t.updated_at)}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Lock, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge, UrgencyBadge } from "@/components/ui/badge";
import { ErrorBanner } from "@/components/ui/states";
import { formatRelativeDate } from "@/lib/utils";
import type { SupportTicket, TicketMessage, TicketStatusHistory } from "@/types/domain";

function TrackContent() {
  const params = useSearchParams();
  const [token, setToken] = useState(params.get("token") ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    ticket: SupportTicket & { department_name?: string };
    history: TicketStatusHistory[];
    messages: TicketMessage[];
  } | null>(null);

  const lookup = React.useCallback(async (tok: string) => {
    if (!tok.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const listRes = await fetch(`/api/tickets?anonToken=${encodeURIComponent(tok.trim())}`);
      const listJson = await listRes.json();
      if (!listRes.ok || !listJson.tickets?.[0]) {
        setError(listJson.error ?? "No matching anonymous request found.");
        setData(null);
        return;
      }
      const ticketId = listJson.tickets[0].id;
      const detailRes = await fetch(
        `/api/tickets/${ticketId}?anonToken=${encodeURIComponent(tok.trim())}`
      );
      const detailJson = await detailRes.json();
      if (!detailRes.ok) {
        setError(detailJson.error ?? "Unable to load request details.");
        return;
      }
      setData(detailJson);
    } catch {
      setError("Network error while looking up tracking token.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = params.get("token");
    if (!initial) return;
    const raf = requestAnimationFrame(() => {
      void lookup(initial);
    });
    return () => cancelAnimationFrame(raf);
  }, [params, lookup]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#172554]">
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#16A34A]">
              <Lock className="h-4 w-4" /> Anonymous Request Tracker
            </div>
            <CardTitle>Track an Anonymous Support Request</CardTitle>
            <CardDescription>
              Enter the private tracking token issued when you submitted anonymously.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                lookup(token);
              }}
              className="flex gap-2"
            >
              <Input
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="e.g. ANON-A1B2C3D4"
                aria-label="Anonymous tracking token"
              />
              <Button type="submit" loading={loading}>
                <Search className="h-4 w-4" /> Lookup
              </Button>
            </form>

            {error && <ErrorBanner message={error} />}

            {data && (
              <div className="space-y-4 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold text-[#172554]">
                      {data.ticket.ticket_number}
                    </p>
                    <p className="text-xs text-slate-500">
                      {data.ticket.category} · {data.ticket.department_name}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <UrgencyBadge urgency={data.ticket.urgency} />
                    <StatusBadge status={data.ticket.status} />
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Timeline
                  </p>
                  {data.history.map((h) => (
                    <div key={h.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                      <div className="flex justify-between font-semibold text-[#172554]">
                        <span className="capitalize">{h.to_status.replace("_", " ")}</span>
                        <span className="text-slate-400">{formatRelativeDate(h.created_at)}</span>
                      </div>
                      <p className="mt-0.5 text-slate-600">{h.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading tracker...</div>}>
      <TrackContent />
    </Suspense>
  );
}

"use client";

import { useEffect, useState } from "react";
import { RoleNavbar } from "@/components/layout/RoleNavbar";
import { SessionProvider } from "@/components/auth/SessionProvider";

interface OverviewData {
  totalTickets: number;
  syncFailures: number;
  byStatus: { status: string; count: number }[];
  recentTickets: {
    id: string;
    title: string;
    category: string;
    status: string;
    snNumber?: string | null;
    snSyncStatus?: string | null;
  }[];
}

function AdminDashboardContent() {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview");
      if (res.ok) {
        setOverview(await res.json());
      } else {
        setError("Failed to load admin overview.");
      }
    } catch {
      setError("Network error loading admin overview.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const retrySync = async (id: string) => {
    const res = await fetch(`/api/tickets/${id}/retry-sync`, { method: "POST" });
    if (res.ok) {
      setMsg("Retry sync succeeded.");
      loadOverview();
    } else {
      setMsg("Retry sync failed.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <RoleNavbar />
      <main className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">Admin Overview &amp; Sync Monitor</h1>
          {msg && <span className="text-xs px-3 py-1 rounded bg-blue-50 text-blue-700">{msg}</span>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <div className="text-xs text-slate-500">Total Tickets</div>
            <div className="text-2xl font-bold text-slate-900">{overview?.totalTickets ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <div className="text-xs text-slate-500">ServiceNow Sync Failures</div>
            <div className="text-2xl font-bold text-rose-600">{overview?.syncFailures ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <div className="text-xs text-slate-500">Status Buckets</div>
            <div className="text-sm font-medium text-slate-700 mt-1">
              {overview?.byStatus.map((s) => `${s.status}: ${s.count}`).join(" | ") || "None"}
            </div>
          </div>
        </div>

        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">All Tickets &amp; ServiceNow Sync Status</h2>
          <div className="space-y-2.5">
            {(overview?.recentTickets ?? []).map((t) => (
              <div key={t.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm text-slate-900">{t.title}</div>
                  <div className="text-xs text-slate-500">{t.category} • {t.status}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-800">
                    {t.snSyncStatus || "pending"}
                  </span>
                  {t.snNumber && (
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {t.snNumber}
                    </span>
                  )}
                  {t.snSyncStatus === "failed" && (
                    <button
                      onClick={() => retrySync(t.id)}
                      className="text-xs px-3 py-1 rounded bg-blue-600 text-white font-semibold"
                    >
                      Retry Sync
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <SessionProvider>
      <AdminDashboardContent />
    </SessionProvider>
  );
}

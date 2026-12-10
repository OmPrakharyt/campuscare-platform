"use client";

import { useEffect, useState } from "react";
import { RoleNavbar } from "@/components/layout/RoleNavbar";
import { SessionProvider } from "@/components/auth/SessionProvider";

interface TicketItem {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  snNumber?: string | null;
  snSyncStatus?: string | null;
}

interface SnRequest {
  number?: string;
  u_category?: string;
  u_assignment_group?: string;
  u_description?: string;
}

function StaffDashboardContent() {
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [snRequests, setSnRequests] = useState<SnRequest[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [noteBody, setNoteBody] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [tRes, snRes] = await Promise.all([
        fetch("/api/tickets"),
        fetch("/api/servicenow/requests"),
      ]);
      if (tRes.ok) {
        const tData = await tRes.json();
        setTickets(tData.tickets ?? []);
      } else {
        setError("Failed to load staff queue.");
      }
      if (snRes.ok) {
        const snData = await snRes.json();
        setSnRequests(snData.requests ?? []);
      }
    } catch {
      setError("Network error loading staff queue.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/tickets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setStatusMsg(`Updated ticket status to ${status}`);
      loadData();
    }
  };

  const addInternalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !noteBody.trim()) return;
    const res = await fetch(`/api/tickets/${selectedId}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: noteBody.trim(), isInternal: true }),
    });
    if (res.ok) {
      setNoteBody("");
      setStatusMsg("Internal note saved.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <RoleNavbar />
      <main className="max-w-6xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-bold text-slate-900">Staff Assignment Queue</h1>
            {statusMsg && <span className="text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded">{statusMsg}</span>}
          </div>

          <div className="space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{t.title}</span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800">{t.category}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800">{t.status}</span>
                    {t.snNumber && <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">{t.snNumber}</span>}
                  </div>
                </div>
                <p className="text-sm text-slate-600">{t.description}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button onClick={() => updateStatus(t.id, "In Progress")} className="text-xs px-2.5 py-1 rounded bg-amber-100 text-amber-900 font-medium">
                    In Progress
                  </button>
                  <button onClick={() => updateStatus(t.id, "Resolved")} className="text-xs px-2.5 py-1 rounded bg-emerald-600 text-white font-medium">
                    Resolve
                  </button>
                  <button onClick={() => setSelectedId(t.id)} className="text-xs px-2.5 py-1 rounded border border-slate-300 text-slate-700">
                    Add Internal Note
                  </button>
                </div>
              </div>
            ))}
          </div>

          {selectedId && (
            <form onSubmit={addInternalNote} className="pt-3 border-t border-slate-200 flex gap-2">
              <input
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write internal staff note..."
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button type="submit" className="px-4 py-2 bg-slate-900 text-white text-sm font-semibold rounded-lg">
                Save Note
              </button>
            </form>
          )}
        </section>

        <aside className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">ServiceNow Requests Feed</h2>
          <div className="space-y-2.5">
            {snRequests.slice(0, 8).map((r, i) => (
              <div key={i} className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1">
                <div className="font-bold text-slate-800">{r.number} • {r.u_assignment_group || "Support"}</div>
                <div className="text-slate-600">{r.u_description}</div>
              </div>
            ))}
          </div>
        </aside>
      </main>
    </div>
  );
}

export default function StaffPage() {
  return (
    <SessionProvider>
      <StaffDashboardContent />
    </SessionProvider>
  );
}

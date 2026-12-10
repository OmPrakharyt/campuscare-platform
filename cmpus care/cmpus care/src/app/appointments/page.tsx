"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, Clock, MapPin, Video, Phone, Users } from "lucide-react";
import type { Appointment, AuthSession } from "@/types/domain";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/states";

interface EnrichedAppointment extends Appointment {
  student_name: string;
  staff_name: string;
  staff_title: string;
  department_name: string;
}

interface SpecialistOption {
  staff_id: string;
  name: string;
  title: string;
  department_name: string;
  availability: Array<{ day_of_week: number; start_time: string; end_time: string; timezone: string }>;
}

function computeRescheduleWindow() {
  const nextStart = new Date(Date.now() + 48 * 3600 * 1000);
  nextStart.setHours(15, 0, 0, 0);
  const nextEnd = new Date(nextStart.getTime() + 30 * 60 * 1000);
  return { scheduled_start: nextStart.toISOString(), scheduled_end: nextEnd.toISOString() };
}

function AppointmentsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const ticketIdParam = params.get("ticketId") ?? "";

  const [session, setSession] = useState<AuthSession | null>(null);
  const [appointments, setAppointments] = useState<EnrichedAppointment[]>([]);
  const [specialists, setSpecialists] = useState<SpecialistOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [staffId, setStaffId] = useState("");
  const [dateStr, setDateStr] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [timeSlot, setTimeSlot] = useState("11:00");
  const [meetingType, setMeetingType] = useState<"in_person" | "video" | "phone">("in_person");
  const [notes, setNotes] = useState("");
  const [booking, setBooking] = useState(false);

  const fetchAppointments = useCallback(async () => {
    try {
      const sRes = await fetch("/api/auth/session");
      const sJson = await sRes.json();
      if (!sJson.authenticated) {
        router.push("/login");
        return;
      }
      setSession(sJson.session);

      const res = await fetch("/api/appointments");
      const data = await res.json();
      setAppointments(data.appointments ?? []);
      setSpecialists(data.specialists ?? []);
      if (data.specialists?.[0]) {
        setStaffId((prev) => prev || data.specialists[0].staff_id);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  const load = useCallback(async () => {
    setLoading(true);
    await fetchAppointments();
  }, [fetchAppointments]);

  useEffect(() => {
    void fetchAppointments();
  }, [fetchAppointments]);

  async function bookSlot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBooking(true);
    try {
      const start = new Date(`${dateStr}T${timeSlot}:00`);
      const end = new Date(start.getTime() + 30 * 60 * 1000);
      const spec = specialists.find((s) => s.staff_id === staffId);

      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket_id: ticketIdParam || null,
          staff_id: staffId,
          scheduled_start: start.toISOString(),
          scheduled_end: end.toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
          meeting_type: meetingType,
          location_or_link:
            meetingType === "video"
              ? "CampusCare Secure Video Room"
              : meetingType === "phone"
                ? "Scheduled Callback"
                : `${spec?.department_name ?? "Support"} Office`,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to book slot.");
        return;
      }
      setNotice("Appointment confirmed! Double-booking checks passed and reminders are active.");
      setNotes("");
      await load();
    } finally {
      setBooking(false);
    }
  }

  async function updateAppointment(id: string, action: "cancel" | "complete" | "reschedule") {
    setError(null);
    const payload: Record<string, unknown> = { action };
    if (action === "reschedule") {
      Object.assign(payload, computeRescheduleWindow());
    }
    const res = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not update appointment.");
      return;
    }
    setNotice(`Appointment ${action}d successfully.`);
    await load();
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-5xl p-6 space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
            Support Appointments
          </h1>
          <p className="text-sm text-[#64748B]">
            Book, reschedule, or cancel 1:1 sessions with built-in double-booking protection.
          </p>
        </div>

        {error && <ErrorBanner message={error} />}
        {notice && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
            {notice}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Booking Form */}
          {session.profile.role === "student" && (
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Book a Support Session</CardTitle>
                <CardDescription>
                  Choose a specialist, meeting format, and open 30-minute time slot.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={bookSlot} className="space-y-4">
                  <div>
                    <label htmlFor="spec-select" className="mb-1.5 block text-xs font-semibold">
                      Support Specialist
                    </label>
                    <Select
                      id="spec-select"
                      value={staffId}
                      onChange={(e) => setStaffId(e.target.value)}
                    >
                      {specialists.map((s) => (
                        <option key={s.staff_id} value={s.staff_id}>
                          {s.name} ({s.department_name})
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="appt-date" className="mb-1.5 block text-xs font-semibold">
                        Date
                      </label>
                      <Input
                        id="appt-date"
                        type="date"
                        required
                        value={dateStr}
                        onChange={(e) => setDateStr(e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="appt-time" className="mb-1.5 block text-xs font-semibold">
                        Time Slot
                      </label>
                      <Select
                        id="appt-time"
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                      >
                        {["10:00", "11:00", "12:00", "14:30", "15:30", "16:30"].map((slot) => (
                          <option key={slot} value={slot}>
                            {slot} (30 mins)
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">Meeting Type</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: "in_person" as const, label: "In Person", icon: Users },
                        { id: "video" as const, label: "Video", icon: Video },
                        { id: "phone" as const, label: "Phone", icon: Phone },
                      ].map((opt) => {
                        const Icon = opt.icon;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setMeetingType(opt.id)}
                            className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-xs font-medium cursor-pointer ${
                              meetingType === opt.id
                                ? "border-[#16A34A] bg-emerald-50 text-[#16A34A]"
                                : "border-slate-200 text-slate-600"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="appt-notes" className="mb-1.5 block text-xs font-semibold">
                      Optional Note
                    </label>
                    <Input
                      id="appt-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="What would you like to discuss?"
                    />
                  </div>

                  <Button type="submit" className="w-full" loading={booking}>
                    Confirm Appointment
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Appointments List */}
          <div className={session.profile.role === "student" ? "lg:col-span-7" : "lg:col-span-12"}>
            <Card>
              <CardHeader>
                <CardTitle>Scheduled &amp; Past Appointments</CardTitle>
                <CardDescription>All times shown in your local / institutional timezone.</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <Skeleton className="h-40 w-full" />
                ) : appointments.length === 0 ? (
                  <EmptyState
                    icon={<Calendar className="h-6 w-6" />}
                    title="No appointments scheduled"
                    description="Book a 1:1 session with a mentor, counselor, or department advisor anytime."
                  />
                ) : (
                  <div className="space-y-3">
                    {appointments.map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-semibold text-[#172554] dark:text-white">
                              {session.profile.role === "student" ? a.staff_name : a.student_name}
                            </span>
                            <Badge
                              variant={
                                a.status === "cancelled"
                                  ? "red"
                                  : a.status === "completed"
                                    ? "green"
                                    : "blue"
                              }
                            >
                              {a.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500">{a.department_name}</p>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-[#16A34A]" />
                              {new Date(a.scheduled_start).toLocaleString("en-IN", {
                                weekday: "short",
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#16A34A]" />
                              {a.location_or_link}
                            </span>
                          </div>
                        </div>

                        {a.status !== "cancelled" && a.status !== "completed" && (
                          <div className="flex flex-wrap gap-2">
                            {session.profile.role !== "student" && (
                              <Button
                                size="sm"
                                onClick={() => updateAppointment(a.id, "complete")}
                              >
                                Complete
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateAppointment(a.id, "reschedule")}
                            >
                              Reschedule (+2d)
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => updateAppointment(a.id, "cancel")}
                            >
                              Cancel
                            </Button>
                          </div>
                        )}
                      </div>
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

export default function AppointmentsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading appointments...</div>}>
      <AppointmentsContent />
    </Suspense>
  );
}

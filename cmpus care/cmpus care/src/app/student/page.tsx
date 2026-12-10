import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  HeartHandshake,
  Laptop,
  Megaphone,
  MessageCircleHeart,
  PlusCircle,
  ShieldAlert,
  Stethoscope,
  Wallet,
} from "lucide-react";
import { getServerSession, getRoleDashboardPath } from "@/lib/auth/session";
import { readDatabase } from "@/lib/database/store";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, UrgencyBadge } from "@/components/ui/badge";
import { formatRelativeDate } from "@/lib/utils";

const QUICK_CATEGORIES = [
  { label: "Academic Support", icon: BookOpen, hint: "Coursework & exams" },
  { label: "Mental Wellbeing", icon: HeartHandshake, hint: "Confidential counseling" },
  { label: "Financial Assistance", icon: Wallet, hint: "Scholarships & fees" },
  { label: "Career and Placement", icon: Briefcase, hint: "Internships & resumes" },
  { label: "Harassment and Safety", icon: ShieldAlert, hint: "Protected safeguarding" },
  { label: "Hostel and Accommodation", icon: Building2, hint: "Rooms & maintenance" },
  { label: "Health and Accessibility", icon: Stethoscope, hint: "Clinic & accommodations" },
  { label: "Technical Support", icon: Laptop, hint: "Portal, LMS & Wi-Fi" },
];

export default async function StudentDashboardPage() {
  const session = await getServerSession();
  if (!session) redirect("/login");
  if (session.profile.role !== "student") {
    redirect(getRoleDashboardPath(session.profile.role));
  }

  const db = readDatabase();
  const myTickets = db.support_tickets
    .filter((t) => t.student_id === session.profile.id)
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

  const activeTickets = myTickets.filter((t) => !["resolved", "closed"].includes(t.status));
  const upcomingAppointments = db.appointments
    .filter((a) => a.student_id === session.profile.id && a.status !== "cancelled" && a.status !== "completed")
    .sort((a, b) => new Date(a.scheduled_start).getTime() - new Date(b.scheduled_start).getTime());

  const recentNotifications = db.notifications
    .filter((n) => n.recipient_profile_id === session.profile.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 3);

  const recommendedResources = db.support_resources.filter((r) => r.is_active).slice(0, 3);
  const announcements = db.campus_announcements
    .filter((a) => a.is_active && (a.audience === "all" || a.audience === "students"))
    .slice(0, 2);

  const firstName = session.profile.full_name.split(" ")[0];

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        {/* Warm Welcome Hero */}
        <section className="rounded-2xl border border-emerald-200/70 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
                Student Support Portal
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172554] dark:text-white">
                Hello, {firstName}!
              </h1>
              <p className="text-base text-[#172033] dark:text-slate-200">
                What can we help you with today?
              </p>
              <p className="text-sm text-[#64748B] dark:text-slate-400">
                You&apos;re not alone. Reaching out is a positive first step.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link href="/get-help">
                <Button size="lg">
                  <PlusCircle className="h-5 w-5" />
                  Get Help
                </Button>
              </Link>
              <Link href="/assistant">
                <Button variant="outline" size="lg">
                  <MessageCircleHeart className="h-5 w-5 text-[#16A34A]" />
                  Ask CampusCare Assistant
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Quick Support Categories */}
        <section aria-labelledby="quick-categories-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="quick-categories-heading"
              className="font-display text-base font-semibold text-[#172554] dark:text-white"
            >
              Quick support pathways
            </h2>
            <Link href="/get-help" className="text-xs font-semibold text-[#16A34A] hover:underline">
              Not sure? Just describe it →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {QUICK_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.label}
                  href={`/get-help?category=${encodeURIComponent(cat.label)}`}
                  className="group rounded-2xl border border-slate-200/80 bg-white p-4 transition-all hover:border-[#16A34A] hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <Icon className="h-5 w-5 text-[#16A34A] transition-transform group-hover:scale-105" />
                  <p className="mt-2.5 font-display text-sm font-semibold text-[#172554] dark:text-slate-100">
                    {cat.label}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">{cat.hint}</p>
                </Link>
              );
            })}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Active Requests */}
          <div className="lg:col-span-7 space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Active Support Requests</CardTitle>
                  <CardDescription>Track progress and message your assigned team.</CardDescription>
                </div>
                <Link href="/requests" className="text-xs font-semibold text-[#16A34A] hover:underline">
                  View all ({myTickets.length})
                </Link>
              </CardHeader>
              <CardContent>
                {activeTickets.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
                    <p className="text-sm font-medium text-[#172033] dark:text-slate-200">
                      You have no active requests right now.
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Whenever something comes up, we&apos;re a click away.
                    </p>
                    <Link href="/get-help" className="mt-3 inline-block">
                      <Button size="sm">Start a Request</Button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeTickets.slice(0, 4).map((ticket) => {
                      const dept = db.departments.find((d) => d.id === ticket.department_id);
                      return (
                        <Link
                          key={ticket.id}
                          href={`/requests/${ticket.id}`}
                          className="block rounded-xl border border-slate-200/90 p-4 transition-colors hover:border-[#16A34A]/60 hover:bg-emerald-50/20 dark:border-slate-800 dark:hover:bg-slate-800/40"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-[#172554] dark:text-blue-300">
                                {ticket.ticket_number}
                              </span>
                              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                                {ticket.category}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <UrgencyBadge urgency={ticket.urgency} />
                              <StatusBadge status={ticket.status} />
                            </div>
                          </div>
                          <p className="mt-2 line-clamp-2 text-sm text-[#172033] dark:text-slate-200">
                            {ticket.original_description}
                          </p>
                          <div className="mt-2.5 flex items-center justify-between text-xs text-[#64748B]">
                            <span>{dept?.name ?? "Support Team"}</span>
                            <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
                              Updated {formatRelativeDate(ticket.updated_at)}
                              <ArrowRight className="h-3 w-3" />
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Campus Announcements */}
            {announcements.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Megaphone className="h-4 w-4 text-[#16A34A]" />
                    <CardTitle className="text-base">Campus Announcements</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {announcements.map((ann) => (
                    <div
                      key={ann.id}
                      className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60"
                    >
                      <p className="text-sm font-semibold text-[#172554] dark:text-white">
                        {ann.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
                        {ann.body}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column: Appointments, Notifications, Resources */}
          <div className="lg:col-span-5 space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#16A34A]" />
                  <CardTitle className="text-base">Upcoming Appointments</CardTitle>
                </div>
                <Link href="/appointments" className="text-xs font-semibold text-[#16A34A] hover:underline">
                  Manage
                </Link>
              </CardHeader>
              <CardContent>
                {upcomingAppointments.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    No upcoming appointments.{" "}
                    <Link href="/appointments" className="font-semibold text-[#16A34A] hover:underline">
                      Book a session
                    </Link>
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {upcomingAppointments.slice(0, 3).map((appt) => {
                      const staff = db.staff_profiles.find((s) => s.id === appt.staff_id);
                      const staffProf = staff
                        ? db.profiles.find((p) => p.id === staff.profile_id)
                        : null;
                      return (
                        <div
                          key={appt.id}
                          className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                        >
                          <p className="font-semibold text-[#172554] dark:text-white">
                            {staffProf?.full_name ?? "Support Specialist"}
                          </p>
                          <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                            {new Date(appt.scheduled_start).toLocaleString("en-IN", {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            · {appt.meeting_type.replace("_", " ")}
                          </p>
                          <p className="mt-0.5 text-slate-500">{appt.location_or_link}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#16A34A]" />
                  <CardTitle className="text-base">Recent Updates</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {recentNotifications.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No recent notifications yet.</p>
                ) : (
                  <div className="space-y-2">
                    {recentNotifications.map((n) => (
                      <Link
                        key={n.id}
                        href={n.action_url}
                        className="block rounded-xl bg-slate-50 p-3 text-xs hover:bg-slate-100 dark:bg-slate-800/60"
                      >
                        <p className="font-semibold text-[#172033] dark:text-slate-100">{n.title}</p>
                        <p className="mt-0.5 text-slate-500">{n.preview_text}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#16A34A]" />
                  <CardTitle className="text-base">Recommended Resources</CardTitle>
                </div>
                <Link href="/resources" className="text-xs font-semibold text-[#16A34A] hover:underline">
                  Directory
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {recommendedResources.map((r) => (
                  <Link
                    key={r.id}
                    href="/resources"
                    className="block rounded-xl border border-slate-200 p-3 text-xs hover:border-[#16A34A]/50 dark:border-slate-800"
                  >
                    <p className="font-semibold text-[#172554] dark:text-white">{r.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-slate-600 dark:text-slate-400">
                      {r.summary}
                    </p>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

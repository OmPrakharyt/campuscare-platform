"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Calendar,
  Compass,
  FileText,
  HeartHandshake,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircleHeart,
  Moon,
  PlusCircle,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import type { AppNotification, AuthSession, UserRole } from "@/types/domain";
import { DEMO_ACCOUNTS } from "@/lib/database/seed-data";
import { cn, formatRelativeDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  highlight?: boolean;
}

function getNavForRole(role: UserRole): NavItem[] {
  switch (role) {
    case "student":
      return [
        { href: "/student", label: "Home", icon: Home },
        { href: "/get-help", label: "Get Help", icon: PlusCircle, highlight: true },
        { href: "/assistant", label: "AI Assistant", icon: MessageCircleHeart },
        { href: "/requests", label: "My Requests", icon: FileText },
        { href: "/appointments", label: "Appointments", icon: Calendar },
        { href: "/resources", label: "Resources", icon: BookOpen },
      ];
    case "faculty":
      return [
        { href: "/faculty", label: "Mentor Queue", icon: LayoutDashboard },
        { href: "/appointments", label: "Appointments", icon: Calendar },
        { href: "/resources", label: "Resources", icon: BookOpen },
      ];
    case "counselor":
      return [
        { href: "/counselor", label: "Wellbeing Desk", icon: HeartHandshake },
        { href: "/appointments", label: "Sessions", icon: Calendar },
        { href: "/resources", label: "Resources", icon: BookOpen },
      ];
    case "department_staff":
      return [
        { href: "/department", label: "Department Desk", icon: Compass },
        { href: "/appointments", label: "Appointments", icon: Calendar },
        { href: "/resources", label: "Resources", icon: BookOpen },
      ];
    case "admin":
      return [
        { href: "/admin", label: "Admin Console", icon: ShieldCheck },
        { href: "/department", label: "Triage Queues", icon: Compass },
        { href: "/resources", label: "Resources", icon: BookOpen },
      ];
  }
}

export function AppShell({
  session,
  children,
}: {
  session: AuthSession;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [demoSwitchOpen, setDemoSwitchOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [darkMode, setDarkMode] = useState(false);

  const navItems = getNavForRole(session.profile.role);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const saved = localStorage.getItem("campuscare_theme");
      if (saved === "dark") {
        document.documentElement.classList.add("dark");
        setDarkMode(true);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) {
          setNotifications(data.notifications ?? []);
          setUnreadCount(data.unreadCount ?? 0);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  function toggleTheme() {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("campuscare_theme", next ? "dark" : "light");
  }

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }

  async function switchDemoAccount(email: string) {
    setDemoSwitchOpen(false);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demoEmail: email }),
    });
    const data = await res.json();
    if (res.ok && data.redirectTo) {
      router.push(data.redirectTo);
      router.refresh();
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link
              href={navItems[0]?.href ?? "/"}
              className="flex items-center gap-2.5 font-display font-bold text-[#172554] dark:text-white"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#16A34A] text-white shadow-sm">
                <HeartHandshake className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-base sm:text-lg tracking-tight">CampusCare AI</span>
            </Link>

            {session.isDemoSession && (
              <div className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => setDemoSwitchOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  <span>DEMO ENVIRONMENT</span>
                </button>
                {demoSwitchOpen && (
                  <div className="absolute left-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900 z-50">
                    <p className="px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Switch Hackathon Demo Role
                    </p>
                    <div className="space-y-1">
                      {DEMO_ACCOUNTS.map((acc) => (
                        <button
                          key={acc.email}
                          type="button"
                          onClick={() => switchDemoAccount(acc.email)}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer",
                            session.profile.email === acc.email && "bg-emerald-50 text-emerald-800 font-semibold dark:bg-emerald-950/50 dark:text-emerald-300"
                          )}
                        >
                          <span>{acc.label}</span>
                          {session.profile.email === acc.email && (
                            <UserCheck className="h-3.5 w-3.5" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Desktop Nav */}
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/student" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    item.highlight && !active
                      ? "bg-[#16A34A] text-white hover:bg-[#15803D]"
                      : active
                        ? "bg-[#172554]/8 text-[#172554] font-semibold dark:bg-slate-800 dark:text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-[#172033] dark:text-slate-300 dark:hover:bg-slate-800"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#16A34A] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900 z-50">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="font-display text-sm font-semibold">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-medium text-[#16A34A] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      You are all caught up.
                    </p>
                  ) : (
                    <div className="max-h-72 space-y-1.5 overflow-y-auto">
                      {notifications.slice(0, 6).map((n) => (
                        <Link
                          key={n.id}
                          href={n.action_url}
                          onClick={() => setNotifOpen(false)}
                          className={cn(
                            "block rounded-xl p-2.5 text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800",
                            !n.is_read && "bg-emerald-50/70 dark:bg-emerald-950/30"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#172033] dark:text-slate-100">
                              {n.title}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatRelativeDate(n.created_at)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                            {n.preview_text}
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {session.profile.role === "student" && (
              <Link
                href="/preferences"
                aria-label="Preferences and privacy settings"
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <Settings className="h-4 w-4" />
              </Link>
            )}

            <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
              <div className="text-right">
                <p className="text-xs font-semibold leading-tight text-[#172033] dark:text-white">
                  {session.profile.full_name}
                </p>
                <p className="text-[11px] capitalize text-slate-500">
                  {session.profile.role.replace("_", " ")}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white p-4 md:hidden dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <div>
                <p className="text-sm font-semibold">{session.profile.full_name}</p>
                <p className="text-xs capitalize text-slate-500">
                  {session.profile.role.replace("_", " ")}
                </p>
              </div>
              {session.isDemoSession && <Badge variant="amber">DEMO</Badge>}
            </div>
            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Icon className="h-4 w-4 text-[#16A34A]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              {session.profile.role === "student" && (
                <Link
                  href="/preferences"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Settings className="h-4 w-4 text-slate-500" />
                  <span>Privacy & Preferences</span>
                </Link>
              )}
              {session.isDemoSession && (
                <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800">
                  <p className="px-3 py-1 text-[11px] font-semibold uppercase text-slate-400">
                    Quick Switch Demo Role
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 mt-1">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          switchDemoAccount(acc.email);
                        }}
                        className="rounded-lg border border-slate-200 px-2 py-1.5 text-left text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700"
                      >
                        {acc.label.split(" (")[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 pb-24 md:pb-10">
        {children}
      </main>

      {/* Mobile Bottom Nav for Students */}
      {session.profile.role === "student" && (
        <nav
          aria-label="Mobile quick navigation"
          className="fixed bottom-0 inset-x-0 z-40 flex items-center justify-around border-t border-slate-200 bg-white/95 py-2 backdrop-blur-sm md:hidden dark:border-slate-800 dark:bg-slate-900/95"
        >
          {[
            { href: "/student", label: "Home", icon: Home },
            { href: "/get-help", label: "Get Help", icon: PlusCircle },
            { href: "/assistant", label: "Assistant", icon: MessageCircleHeart },
            { href: "/requests", label: "Requests", icon: FileText },
            { href: "/appointments", label: "Bookings", icon: Calendar },
          ].map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium",
                  active ? "text-[#16A34A]" : "text-slate-500 dark:text-slate-400"
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lock, Settings } from "lucide-react";
import type { AuthSession, PrivacyMode, StudentPreferences, SupportedLanguage } from "@/types/domain";
import { LANGUAGE_LABELS } from "@/config/constants";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/states";

export default function PreferencesPage() {
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [prefs, setPrefs] = useState<Partial<StudentPreferences>>({
    preferred_language: "en",
    preferred_contact_mode: "in_app",
    email_notifications: true,
    appointment_reminders: true,
    default_privacy_mode: "identified",
    reduced_motion: false,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((s) => {
        if (!s.authenticated) {
          router.push("/login");
          return;
        }
        setSession(s.session);
        setFullName(s.session.profile.full_name);
        setPhone(s.session.profile.phone ?? "");
        if (s.preferences) setPrefs(s.preferences);
      });
  }, [router]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          phone,
          ...prefs,
        }),
      });
      if (res.ok) setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-[#16A34A]" />
            <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
              Profile &amp; Privacy Preferences
            </h1>
          </div>
          <p className="text-sm text-[#64748B]">
            Customize your language, privacy defaults, and notification settings.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Personal &amp; Communication Settings</CardTitle>
            <CardDescription>
              {session.profile.email} · {session.profile.student_id ?? session.profile.role}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pref-name" className="mb-1.5 block text-xs font-semibold">
                    Full Name
                  </label>
                  <Input
                    id="pref-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="pref-phone" className="mb-1.5 block text-xs font-semibold">
                    Phone Number
                  </label>
                  <Input
                    id="pref-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pref-lang" className="mb-1.5 block text-xs font-semibold">
                    Preferred Language
                  </label>
                  <Select
                    id="pref-lang"
                    value={prefs.preferred_language}
                    onChange={(e) =>
                      setPrefs({ ...prefs, preferred_language: e.target.value as SupportedLanguage })
                    }
                  >
                    {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((l) => (
                      <option key={l} value={l}>
                        {LANGUAGE_LABELS[l]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label htmlFor="pref-privacy" className="mb-1.5 block text-xs font-semibold">
                    Default Request Privacy
                  </label>
                  <Select
                    id="pref-privacy"
                    value={prefs.default_privacy_mode}
                    onChange={(e) =>
                      setPrefs({ ...prefs, default_privacy_mode: e.target.value as PrivacyMode })
                    }
                  >
                    <option value="identified">Identified (Recommended)</option>
                    <option value="confidential">Confidential (Restricted)</option>
                    <option value="anonymous">Anonymous (Tracking Token)</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
                <p className="font-semibold text-[#172554] dark:text-white flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#16A34A]" /> Notifications &amp; Comfort
                </p>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(prefs.email_notifications)}
                    onChange={(e) =>
                      setPrefs({ ...prefs, email_notifications: e.target.checked })
                    }
                    className="accent-[#16A34A]"
                  />
                  Email notifications (never includes confidential complaint text)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(prefs.appointment_reminders)}
                    onChange={(e) =>
                      setPrefs({ ...prefs, appointment_reminders: e.target.checked })
                    }
                    className="accent-[#16A34A]"
                  />
                  Appointment reminders
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(prefs.reduced_motion)}
                    onChange={(e) => setPrefs({ ...prefs, reduced_motion: e.target.checked })}
                    className="accent-[#16A34A]"
                  />
                  Prefer reduced animations
                </label>
              </div>

              <div className="flex items-center justify-between">
                {saved ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                    <CheckCircle2 className="h-4 w-4" /> Preferences saved
                  </span>
                ) : (
                  <span />
                )}
                <Button type="submit" loading={saving}>
                  Save Preferences
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

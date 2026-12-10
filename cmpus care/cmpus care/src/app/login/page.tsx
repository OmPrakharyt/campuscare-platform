"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, HeartHandshake, Lock, Sparkles } from "lucide-react";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/database/seed-data";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/states";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to sign in.");
        return;
      }
      router.push(data.redirectTo || "/student");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoEmail: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to start demo session.");
        return;
      }
      router.push(data.redirectTo || "/student");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="mx-auto w-full max-w-4xl grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-6">
          <Link href="/" className="mb-6 inline-flex items-center gap-2 font-display font-bold text-[#172554]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#16A34A] text-white">
              <HeartHandshake className="h-5 w-5" />
            </span>
            <span className="text-lg">CampusCare AI</span>
          </Link>

          <Card>
            <CardHeader>
              <CardTitle>Welcome back</CardTitle>
              <CardDescription>
                Sign in with your institutional email to track requests, message staff, or book support sessions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                {error && <ErrorBanner message={error} />}

                <div>
                  <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Institutional Email
                  </label>
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rahul.sharma@campus.edu.example"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="password" className="text-xs font-semibold text-slate-700">
                      Password
                    </label>
                    <Link href="/forgot-password" className="text-xs font-medium text-[#16A34A] hover:underline">
                      Forgot password?
                    </Link>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                  />
                </div>

                <Button type="submit" className="w-full" loading={loading}>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-600 space-y-2">
                <p>
                  New student on campus?{" "}
                  <Link href="/register" className="font-semibold text-[#16A34A] hover:underline">
                    Create your student account
                  </Link>
                </p>
                <p>
                  Need to submit without signing in?{" "}
                  <Link href="/get-help?mode=anonymous" className="font-semibold text-[#172554] hover:underline">
                    Submit anonymously →
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {showDemo && (
          <div className="lg:col-span-6 lg:mt-14">
            <Card className="border-amber-200/80 bg-white">
              <CardHeader>
                <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 border border-amber-200">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                  DEMO ENVIRONMENT — FICTIONAL ACCOUNTS
                </div>
                <CardTitle className="pt-1">One-Click Role Walkthrough</CardTitle>
                <CardDescription>
                  Explore each role-based portal immediately, or sign in manually with password{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-[#172554]">
                    {DEMO_PASSWORD}
                  </code>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin(acc.email)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-left transition-colors hover:border-[#16A34A] hover:bg-emerald-50/40 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#172554]">{acc.label}</p>
                      <p className="text-xs text-slate-500">{acc.email}</p>
                    </div>
                    <span className="text-xs font-semibold text-[#16A34A]">Enter →</span>
                  </button>
                ))}
                <div className="flex items-center gap-2 pt-2 text-[11px] text-slate-500">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>
                    All server-side RBAC, counselor confidentiality, and safeguarding rules remain strictly enforced.
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, HeartHandshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/states";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"request" | "confirm" | "done">("request");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function requestReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to request reset.");
        return;
      }
      setInfo(data.message);
      setStep("confirm");
    } finally {
      setLoading(false);
    }
  }

  async function confirmReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, reset_code: resetCode, new_password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to update password.");
        return;
      }
      setInfo(data.message);
      setStep("done");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <Link href="/login" className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#172554]">
          <ArrowLeft className="h-4 w-4" /> Back to Sign In
        </Link>

        <Card>
          <CardHeader>
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#16A34A] text-white">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <CardTitle>Reset your password</CardTitle>
            <CardDescription>
              Enter your institutional email to receive a verification code and set a new password.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && <div className="mb-4"><ErrorBanner message={error} /></div>}

            {step === "request" && (
              <form onSubmit={requestReset} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Institutional Email
                  </label>
                  <Input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rahul.sharma@campus.edu.example"
                  />
                </div>
                <Button type="submit" className="w-full" loading={loading}>
                  Send Reset Instructions
                </Button>
              </form>
            )}

            {step === "confirm" && (
              <form onSubmit={confirmReset} className="space-y-4">
                {info && (
                  <p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-900 border border-blue-200">
                    {info}
                  </p>
                )}
                <div>
                  <label htmlFor="reset-code" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Verification Code
                  </label>
                  <Input
                    id="reset-code"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="CAMPUS-RESET-2026"
                  />
                </div>
                <div>
                  <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    New Password
                  </label>
                  <Input
                    id="new-password"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                  />
                </div>
                <Button type="submit" className="w-full" loading={loading}>
                  Update Password
                </Button>
              </form>
            )}

            {step === "done" && (
              <div className="space-y-4 text-center py-4">
                <CheckCircle2 className="mx-auto h-10 w-10 text-[#16A34A]" />
                <p className="text-sm text-slate-700">{info}</p>
                <Link href="/login">
                  <Button className="w-full">Continue to Sign In</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

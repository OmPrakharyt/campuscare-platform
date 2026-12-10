"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, HeartHandshake, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/states";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    student_id: "",
    department: "Computer Science",
    course: "B.Tech CSE",
    semester: "2nd Semester",
    phone: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to register.");
        return;
      }
      router.push(data.redirectTo || "/student");
      router.refresh();
    } catch {
      setError("Network error during registration. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="mx-auto w-full max-w-xl">
        <Link href="/" className="mb-6 inline-flex items-center gap-2 font-display font-bold text-[#172554]">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#16A34A] text-white">
            <HeartHandshake className="h-5 w-5" />
          </span>
          <span className="text-lg">CampusCare AI</span>
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>Create Your Student Account</CardTitle>
            <CardDescription>
              Join CampusCare AI to submit support requests, track updates, and book sessions in one place.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <ErrorBanner message={error} />}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="full_name" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Full Name *
                  </label>
                  <Input
                    id="full_name"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    placeholder="e.g. Ananya Panda"
                  />
                </div>
                <div>
                  <label htmlFor="student_id" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Student ID *
                  </label>
                  <Input
                    id="student_id"
                    required
                    value={form.student_id}
                    onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                    placeholder="e.g. CC2026205"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Institutional Email *
                </label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@campus.edu.example"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="department" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Department *
                  </label>
                  <Input
                    id="department"
                    required
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="course" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Course *
                  </label>
                  <Input
                    id="course"
                    required
                    value={form.course}
                    onChange={(e) => setForm({ ...form, course: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="semester" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Semester *
                  </label>
                  <Select
                    id="semester"
                    value={form.semester}
                    onChange={(e) => setForm({ ...form, semester: e.target.value })}
                  >
                    {[
                      "1st Semester",
                      "2nd Semester",
                      "3rd Semester",
                      "4th Semester",
                      "5th Semester",
                      "6th Semester",
                      "7th Semester",
                      "8th Semester",
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Password (min 8 chars) *
                  </label>
                  <Input
                    id="password"
                    type="password"
                    required
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="At least 8 characters"
                  />
                </div>
                <div>
                  <label htmlFor="phone" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Phone Number (Optional)
                  </label>
                  <Input
                    id="phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91-9800000000"
                  />
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-900 border border-emerald-200">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A] mt-0.5" />
                <span>
                  Public registration creates a Student account only. Staff, counselor, and safeguarding accounts are provisioned internally by administrators.
                </span>
              </div>

              <Button type="submit" className="w-full" loading={loading}>
                Create Student Account
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <p className="mt-4 text-center text-xs text-slate-600">
              Already registered?{" "}
              <Link href="/login" className="font-semibold text-[#16A34A] hover:underline">
                Sign in here
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, MapPin, PhoneCall, Search } from "lucide-react";
import type { AuthSession, SupportResource } from "@/types/domain";
import { EMERGENCY_CONTACTS } from "@/config/constants";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/states";

const RESOURCE_CATEGORIES = [
  "all",
  "Academic support",
  "Scholarships",
  "Wellbeing",
  "Career guidance",
  "Anti-ragging",
  "Health services",
  "Accessibility",
  "Hostel support",
  "Administrative help",
  "Emergency contacts",
];

export default function ResourcesPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [resources, setResources] = useState<SupportResource[]>([]);
  const [category, setCategory] = useState("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => setSession(d.authenticated ? d.session : null))
      .catch(() => {});

    fetch("/api/resources")
      .then((r) => r.json())
      .then((d) => setResources(d.resources ?? []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = resources.filter((r) => {
    if (category !== "all" && r.category !== category) return false;
    if (
      q.trim() &&
      !r.title.toLowerCase().includes(q.toLowerCase()) &&
      !r.summary.toLowerCase().includes(q.toLowerCase()) &&
      !r.category.toLowerCase().includes(q.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const body = (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
          Campus Support Directory
        </h1>
        <p className="text-sm text-[#64748B]">
          Verified campus offices, drop-in clinics, scholarships, accessibility services, and 24/7 helplines.
        </p>
      </div>

      {/* Emergency Helplines strip */}
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 dark:border-red-900 dark:bg-red-950/30">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#DC2626]">
          <PhoneCall className="h-4 w-4" /> 24/7 Immediate Helplines
        </div>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {EMERGENCY_CONTACTS.map((c) => (
            <div key={c.name} className="rounded-xl bg-white p-3 text-xs shadow-sm dark:bg-slate-900">
              <p className="font-semibold text-[#172554] dark:text-white">{c.name}</p>
              <p className="mt-0.5 font-bold text-[#DC2626]">{c.phone}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{c.availability}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search scholarships, counseling, math clinics, accessibility..."
            className="pl-9"
            aria-label="Search campus resources"
          />
        </div>
        <Select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="sm:w-56"
          aria-label="Filter resource category"
        >
          {RESOURCE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === "all" ? "All Resource Categories" : c}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching resources"
          description="Try a different search keyword or browse all resource categories."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((res) => (
            <Card key={res.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={res.is_emergency ? "red" : "green"}>{res.category}</Badge>
                  <span className="text-[11px] text-slate-500">{res.office_hours}</span>
                </div>
                <CardTitle className="pt-1 text-base">{res.title}</CardTitle>
                <CardDescription>{res.summary}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <p className="leading-relaxed">{res.content}</p>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  <p className="inline-flex items-center gap-1.5 font-medium text-[#172554] dark:text-slate-200">
                    <MapPin className="h-3.5 w-3.5 text-[#16A34A]" /> {res.location}
                  </p>
                  <p className="text-slate-500">Contact: {res.contact_info}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );

  if (session) {
    return <AppShell session={session}>{body}</AppShell>;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#172554]">
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>
        {body}
      </div>
    </div>
  );
}

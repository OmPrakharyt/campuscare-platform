import * as React from "react";
import { cn } from "@/lib/utils";
import type { TicketStatus, UrgencyLevel } from "@/types/domain";

export function Badge({
  className,
  variant = "neutral",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "neutral" | "green" | "blue" | "amber" | "red" | "navy" | "purple";
}) {
  const styles: Record<string, string> = {
    neutral: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    green: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
    blue: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800",
    amber: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
    red: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800",
    navy: "bg-[#172554]/10 text-[#172554] border-[#172554]/20 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-800",
    purple: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
      {...props}
    />
  );
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  const map: Record<TicketStatus, { label: string; variant: "neutral" | "green" | "blue" | "amber" | "red" | "navy" | "purple" }> = {
    submitted: { label: "Submitted", variant: "neutral" },
    analyzed: { label: "Analyzed", variant: "blue" },
    pending_review: { label: "Pending Review", variant: "amber" },
    assigned: { label: "Assigned", variant: "blue" },
    accepted: { label: "Accepted", variant: "purple" },
    in_progress: { label: "In Progress", variant: "navy" },
    appointment_scheduled: { label: "Appointment Set", variant: "green" },
    escalated: { label: "Priority Escalated", variant: "amber" },
    resolved: { label: "Resolved", variant: "green" },
    closed: { label: "Closed", variant: "neutral" },
  };
  const cfg = map[status] ?? { label: status, variant: "neutral" };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function UrgencyBadge({ urgency }: { urgency: UrgencyLevel }) {
  const map: Record<UrgencyLevel, { label: string; variant: "neutral" | "blue" | "amber" | "red" }> = {
    Low: { label: "Standard (Low)", variant: "neutral" },
    Medium: { label: "Timely (Medium)", variant: "blue" },
    High: { label: "Prompt (High)", variant: "amber" },
    Critical: { label: "Immediate (Critical)", variant: "red" },
  };
  const cfg = map[urgency] ?? { label: urgency, variant: "neutral" };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

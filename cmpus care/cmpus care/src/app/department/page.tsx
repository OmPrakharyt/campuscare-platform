import { redirect } from "next/navigation";
import { getServerSession, getRoleDashboardPath } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/AppShell";
import { StaffQueueBoard } from "@/components/dashboard/StaffQueueBoard";

export default async function DepartmentDashboardPage() {
  const session = await getServerSession();
  if (!session) redirect("/login");
  if (session.profile.role !== "department_staff" && session.profile.role !== "admin") {
    redirect(getRoleDashboardPath(session.profile.role));
  }

  return (
    <AppShell session={session}>
      <StaffQueueBoard
        session={session}
        heading={`Department Support Desk — ${session.profile.full_name}`}
        subtitle={
          session.staffProfile?.title ??
          "Manage incoming authorized department requests, assignments, and escalations."
        }
        confidentialNotice={
          session.staffProfile?.department_id === "dept-safe"
            ? "Safeguarding Clearance Active: You are viewing protected Harassment & Safety cases strictly restricted to certified Safeguarding Officers."
            : undefined
        }
      />
    </AppShell>
  );
}

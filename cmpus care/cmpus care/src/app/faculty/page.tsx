import { redirect } from "next/navigation";
import { getServerSession, getRoleDashboardPath } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/AppShell";
import { StaffQueueBoard } from "@/components/dashboard/StaffQueueBoard";

export default async function FacultyDashboardPage() {
  const session = await getServerSession();
  if (!session) redirect("/login");
  if (session.profile.role !== "faculty" && session.profile.role !== "admin") {
    redirect(getRoleDashboardPath(session.profile.role));
  }

  return (
    <AppShell session={session}>
      <StaffQueueBoard
        session={session}
        heading={`Welcome, ${session.profile.full_name}`}
        subtitle="Academic Mentoring & Examination Support Queue — accept requests, guide students, and collaborate with colleagues."
      />
    </AppShell>
  );
}

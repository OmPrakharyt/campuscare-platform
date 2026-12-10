import { redirect } from "next/navigation";
import { getServerSession, getRoleDashboardPath } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/AppShell";
import { StaffQueueBoard } from "@/components/dashboard/StaffQueueBoard";

export default async function CounselorDashboardPage() {
  const session = await getServerSession();
  if (!session) redirect("/login");
  if (session.profile.role !== "counselor") {
    redirect(getRoleDashboardPath(session.profile.role));
  }

  return (
    <AppShell session={session}>
      <StaffQueueBoard
        session={session}
        heading={`Confidential Wellbeing Desk — ${session.profile.full_name}`}
        subtitle="Authorized wellbeing referrals, counseling appointments, and follow-up care."
        confidentialNotice="Strict Privacy Protection: Only authorized counselors can access these referrals and restricted clinical notes. Administrators and general faculty cannot view confidential counseling notes."
      />
    </AppShell>
  );
}

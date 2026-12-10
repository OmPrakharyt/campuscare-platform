import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/AppShell";
import { AssistantWorkspace } from "@/components/chatbot/AssistantWidget";

export default async function AssistantPage() {
  const session = await getServerSession();
  if (!session) redirect("/login");

  return (
    <AppShell session={session}>
      <AssistantWorkspace defaultLanguage={session.profile.preferred_language} />
    </AppShell>
  );
}

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { readDatabase, updateDatabase } from "@/lib/database/store";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const db = readDatabase();
  const list = db.notifications
    .filter((n) => n.recipient_profile_id === session.profile.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return NextResponse.json({
    notifications: list,
    unreadCount: list.filter((n) => !n.is_read).length,
  });
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    updateDatabase((db) => {
      if (body?.markAllRead) {
        for (const n of db.notifications) {
          if (n.recipient_profile_id === session.profile.id) n.is_read = true;
        }
      } else if (body?.id) {
        const target = db.notifications.find(
          (n) => n.id === body.id && n.recipient_profile_id === session.profile.id
        );
        if (target) target.is_read = true;
      }
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to update notifications." }, { status: 400 });
  }
}

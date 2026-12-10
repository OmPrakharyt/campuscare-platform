import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isStaffRole, requireUser } from "@/lib/auth";

const messageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const ticket = await db.ticket.findUnique({ where: { id }, select: { id: true, userId: true } });
  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }
  if (ticket.userId !== auth.user.id && !isStaffRole(auth.user.role)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = messageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Message body required." }, { status: 400 });
    }

    const message = await db.message.create({
      data: {
        ticketId: ticket.id,
        senderId: auth.user.id,
        body: parsed.data.body,
      },
    });
    return NextResponse.json({ message }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to add message." }, { status: 500 });
  }
}

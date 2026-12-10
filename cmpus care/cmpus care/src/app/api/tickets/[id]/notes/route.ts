import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";

const noteSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  isInternal: z.boolean().optional().default(true),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["staff", "department_staff", "counselor", "admin", "faculty"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const ticket = await db.ticket.findUnique({ where: { id }, select: { id: true } });
  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = noteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Note body required." }, { status: 400 });
    }

    const note = await db.note.create({
      data: {
        ticketId: ticket.id,
        authorId: auth.user.id,
        body: parsed.data.body,
        isInternal: parsed.data.isInternal,
      },
    });
    return NextResponse.json({ note }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to add note." }, { status: 500 });
  }
}

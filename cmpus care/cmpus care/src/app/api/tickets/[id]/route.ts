import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isStaffRole, requireUser } from "@/lib/auth";
import { resolveServiceNowTicket } from "@/lib/servicenow/client";

const patchTicketSchema = z.object({
  status: z.enum(["Open", "In Progress", "Resolved", "Closed"]).optional(),
  resolutionSummary: z.string().trim().max(2000).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const ticket = await db.ticket.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true, studentId: true } },
      messages: { orderBy: { createdAt: "asc" }, include: { sender: { select: { id: true, name: true, role: true } } } },
      notes: isStaffRole(auth.user.role)
        ? { orderBy: { createdAt: "asc" }, include: { author: { select: { id: true, name: true, role: true } } } }
        : false,
    },
  });

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }
  if (ticket.userId !== auth.user.id && !isStaffRole(auth.user.role)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  return NextResponse.json({ ticket }, { status: 200 });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await db.ticket.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }
  if (existing.userId !== auth.user.id && !isStaffRole(auth.user.role)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = patchTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid update." }, { status: 400 });
    }

    if (parsed.data.status && !isStaffRole(auth.user.role)) {
      return NextResponse.json({ error: "Only staff can update ticket status." }, { status: 403 });
    }

    const updated = await db.ticket.update({
      where: { id },
      data: {
        status: parsed.data.status ?? existing.status,
      },
    });

    if (parsed.data.status === "Resolved" && existing.snSysId && parsed.data.resolutionSummary) {
      try {
        await resolveServiceNowTicket(existing.snSysId, parsed.data.resolutionSummary);
      } catch {
        // best-effort SN resolution sync
      }
    }

    return NextResponse.json({ ticket: updated }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Failed to update ticket." }, { status: 500 });
  }
}

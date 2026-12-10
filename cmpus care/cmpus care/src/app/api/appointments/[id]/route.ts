import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isStaffRole, requireUser } from "@/lib/auth";

const patchAppointmentSchema = z.object({
  status: z.enum(["Scheduled", "Confirmed", "Cancelled", "Completed"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await db.appointment.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Appointment not found." }, { status: 404 });
  }
  if (existing.userId !== auth.user.id && !isStaffRole(auth.user.role)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = patchAppointmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    const appointment = await db.appointment.update({
      where: { id },
      data: { status: parsed.data.status },
    });
    return NextResponse.json({ appointment }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Failed to update appointment." }, { status: 500 });
  }
}

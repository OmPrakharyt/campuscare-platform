import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isStaffRole, requireUser } from "@/lib/auth";

const createAppointmentSchema = z.object({
  type: z.string().trim().min(1).max(100),
  slot: z.string().trim().min(1).max(100),
  staff: z.string().trim().max(100).optional().default("Campus Counselor"),
});

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const where = isStaffRole(auth.user.role) ? {} : { userId: auth.user.id };
  const appointments = await db.appointment.findMany({
    where,
    include: { user: { select: { id: true, name: true, email: true, studentId: true } } },
  });
  return NextResponse.json({ appointments }, { status: 200 });
}

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createAppointmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid appointment." }, { status: 400 });
    }

    const appointment = await db.appointment.create({
      data: {
        userId: auth.user.id,
        type: parsed.data.type,
        slot: parsed.data.slot,
        staff: parsed.data.staff,
        status: "Scheduled",
      },
    });
    return NextResponse.json({ appointment }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create appointment." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isStaffRole, requireUser } from "@/lib/auth";
import { mapCategoryToServiceNow } from "@/lib/servicenow/mapping";
import { syncTicketToServiceNow } from "@/lib/servicenow/client";

const createTicketSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(4000),
  category: z.string().trim().min(1).max(64),
});

export async function GET(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");
  const q = searchParams.get("q")?.trim();

  const where: Record<string, unknown> = {};
  if (!isStaffRole(auth.user.role)) {
    where.userId = auth.user.id;
  }
  if (status && status !== "all") where.status = status;
  if (category && category !== "all") where.category = category;
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { category: { contains: q, mode: "insensitive" } },
    ];
  }

  const tickets = await db.ticket.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, name: true, email: true, studentId: true } },
    },
  });

  return NextResponse.json({ tickets }, { status: 200 });
}

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid ticket payload." }, { status: 400 });
    }

    const mapped = mapCategoryToServiceNow(parsed.data.category);
    const initialSyncStatus = mapped ? "pending" : "skipped";

    // 1. Save to PostgreSQL FIRST
    let ticket = await db.ticket.create({
      data: {
        userId: auth.user.id,
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        status: "Open",
        snSyncStatus: initialSyncStatus,
      },
    });

    // 2. Best-effort sync to ServiceNow via Flask (never fail local save)
    if (mapped) {
      try {
        const syncRes = await syncTicketToServiceNow({
          external_ref: ticket.id,
          category: mapped.category,
          module: mapped.module,
          description: `${ticket.title}: ${ticket.description}`,
          intent: `${mapped.category}_request`,
          student_id: auth.user.studentId ?? null,
        });

        if (syncRes.ok && syncRes.data?.sn_sys_id) {
          ticket = await db.ticket.update({
            where: { id: ticket.id },
            data: {
              snSysId: syncRes.data.sn_sys_id,
              snNumber: syncRes.data.sn_number ?? null,
              snSyncStatus: "synced",
            },
          });
        } else {
          ticket = await db.ticket.update({
            where: { id: ticket.id },
            data: { snSyncStatus: "failed" },
          });
        }
      } catch {
        ticket = await db.ticket.update({
          where: { id: ticket.id },
          data: { snSyncStatus: "failed" },
        });
      }
    }

    return NextResponse.json({ ticket }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create ticket." }, { status: 500 });
  }
}

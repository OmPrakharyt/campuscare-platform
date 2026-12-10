import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { mapCategoryToServiceNow } from "@/lib/servicenow/mapping";
import { syncTicketToServiceNow } from "@/lib/servicenow/client";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["staff", "department_staff", "admin"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const ticket = await db.ticket.findUnique({
    where: { id },
    include: { user: { select: { studentId: true } } },
  });
  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }

  const mapped = mapCategoryToServiceNow(ticket.category);
  if (!mapped) {
    const updated = await db.ticket.update({
      where: { id: ticket.id },
      data: { snSyncStatus: "skipped" },
    });
    return NextResponse.json({ ticket: updated, message: "Sensitive or unmapped category skipped." }, { status: 200 });
  }

  try {
    const syncRes = await syncTicketToServiceNow({
      external_ref: ticket.id,
      category: mapped.category,
      module: mapped.module,
      description: `${ticket.title}: ${ticket.description}`,
      intent: `${mapped.category}_request`,
      student_id: ticket.user?.studentId ?? null,
    });

    if (syncRes.ok && syncRes.data?.sn_sys_id) {
      const updated = await db.ticket.update({
        where: { id: ticket.id },
        data: {
          snSysId: syncRes.data.sn_sys_id,
          snNumber: syncRes.data.sn_number ?? null,
          snSyncStatus: "synced",
        },
      });
      return NextResponse.json({ ticket: updated }, { status: 200 });
    }

    return NextResponse.json({ error: "ServiceNow sync failed." }, { status: 502 });
  } catch {
    return NextResponse.json({ error: "Flask backend unreachable." }, { status: 502 });
  }
}

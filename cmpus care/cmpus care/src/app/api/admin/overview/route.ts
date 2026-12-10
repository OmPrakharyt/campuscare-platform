import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";

export async function GET() {
  const auth = await requireRole(["staff", "department_staff", "admin", "counselor", "faculty"]);
  if (auth.error) return auth.error;

  const [totalTickets, byStatus, byCategory, syncFailures, recentTickets] = await Promise.all([
    db.ticket.count(),
    db.ticket.groupBy({ by: ["status"], _count: { _all: true } }),
    db.ticket.groupBy({ by: ["category"], _count: { _all: true } }),
    db.ticket.count({ where: { snSyncStatus: "failed" } }),
    db.ticket.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true, email: true, studentId: true } } },
    }),
  ]);

  return NextResponse.json({
    totalTickets,
    byStatus: byStatus.map((s) => ({ status: s.status, count: s._count._all })),
    byCategory: byCategory.map((c) => ({ category: c.category, count: c._count._all })),
    syncFailures,
    recentTickets,
  });
}

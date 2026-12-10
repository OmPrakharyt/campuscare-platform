import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkFlaskHealth } from "@/lib/servicenow/client";

const REQUIRED_TABLES = [
  "User",
  "Ticket",
  "Message",
  "Note",
  "Appointment",
  "Preference",
  "Resource",
];

export async function GET() {
  let dbStatus = "ok";
  let missingTables: string[] = [];

  try {
    const rows = await db.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    `;
    const existing = new Set(rows.map((r) => r.tablename));
    missingTables = REQUIRED_TABLES.filter((t) => !existing.has(t));
    if (missingTables.length > 0) {
      dbStatus = "missing_tables";
    }
  } catch {
    dbStatus = "error";
  }

  const flaskHealth = await checkFlaskHealth();
  const isHealthy = dbStatus === "ok";

  return NextResponse.json(
    {
      status: isHealthy ? "ok" : "error",
      db: dbStatus,
      missingTables,
      flaskOnline: flaskHealth.online,
      serviceNow: flaskHealth.online,
      timestamp: new Date().toISOString(),
    },
    { status: isHealthy ? 200 : 503 }
  );
}

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const resources = await db.resource.findMany({ orderBy: { title: "asc" } });
  return NextResponse.json({ resources }, { status: 200 });
}

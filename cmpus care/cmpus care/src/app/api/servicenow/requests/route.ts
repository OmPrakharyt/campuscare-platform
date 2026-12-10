import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { fetchServiceNowRequests } from "@/lib/servicenow/client";

export async function GET() {
  const session = await getServerSession();
  if (!session || (session.profile.role !== "admin" && session.profile.role !== "department_staff")) {
    return NextResponse.json({ error: "Admin or staff access required." }, { status: 403 });
  }

  try {
    const res = await fetchServiceNowRequests(15);
    if (!res.ok) {
      return NextResponse.json({ requests: [], error: "ServiceNow feed unavailable." }, { status: 502 });
    }
    return NextResponse.json({ requests: res.data?.requests ?? [] });
  } catch {
    return NextResponse.json({ requests: [], error: "Flask backend unreachable." }, { status: 502 });
  }
}

import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { fetchStudent360View } from "@/lib/servicenow/client";

export async function GET() {
  const session = await getServerSession();
  const studentId = session?.profile?.student_id;
  if (!session || !studentId) {
    return NextResponse.json({ error: "Authenticated student session required." }, { status: 401 });
  }

  try {
    const res = await fetchStudent360View(studentId);
    if (!res.ok) {
      return NextResponse.json({ tasks: { pending: [], completed: [] }, error: "Unable to load academic tasks." }, { status: 502 });
    }
    return NextResponse.json({
      student: res.data?.student ?? null,
      tasks: res.data?.tasks ?? { pending: [], completed: [] },
    });
  } catch {
    return NextResponse.json({ tasks: { pending: [], completed: [] }, error: "Flask backend unreachable." }, { status: 502 });
  }
}

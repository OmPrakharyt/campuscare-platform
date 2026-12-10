import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email and password required." }, { status: 400 });
    }

    const userRecord = await db.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });
    if (!userRecord) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const valid = await bcrypt.compare(parsed.data.password, userRecord.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role,
      studentId: userRecord.studentId,
    };
    await createSession(user);
    const redirectTo =
      user.role === "admin"
        ? "/admin"
        : ["staff", "department_staff", "counselor", "faculty"].includes(user.role)
          ? "/staff"
          : "/student";
    return NextResponse.json({ user, redirectTo }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}

import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  full_name: z.string().trim().min(1).max(100).optional(),
  email: z.string().trim().email().max(150),
  password: z.string().min(6).max(128),
  role: z.enum(["student", "staff", "department_staff", "counselor", "admin"]).optional().default("student"),
  studentId: z.string().trim().max(64).optional().nullable(),
  student_id: z.string().trim().max(64).optional().nullable(),
});

function getRedirectForRole(role: string): string {
  if (role === "admin") return "/admin";
  if (["staff", "department_staff", "counselor", "faculty"].includes(role)) return "/staff";
  return "/student";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input." }, { status: 400 });
    }

    const resolvedName = parsed.data.name || parsed.data.full_name;
    if (!resolvedName) {
      return NextResponse.json({ error: "Name is required." }, { status: 400 });
    }
    const resolvedStudentId = parsed.data.studentId ?? parsed.data.student_id ?? null;

    const email = parsed.data.email.toLowerCase();
    const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return NextResponse.json({ error: "Email already registered." }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await db.user.create({
      data: {
        name: resolvedName,
        email,
        passwordHash,
        role: parsed.data.role,
        studentId: resolvedStudentId,
      },
      select: { id: true, name: true, email: true, role: true, studentId: true },
    });

    await createSession(user);
    return NextResponse.json({ user, redirectTo: getRedirectForRole(user.role) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}

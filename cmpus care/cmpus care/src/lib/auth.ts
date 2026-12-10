import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

const COOKIE_NAME = "campuscare_session";

function getSecret(): string {
  return process.env.SESSION_SECRET || process.env.INTERNAL_API_KEY || "campuscare-dev-secret-2026";
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", getSecret()).update(payload).digest("hex");
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  studentId: string | null;
}

export async function createSession(user: SessionUser): Promise<string> {
  const payload = Buffer.from(JSON.stringify({ uid: user.id, exp: Date.now() + 7 * 86400 * 1000 })).toString("base64url");
  const token = `${payload}.${sign(payload)}`;
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 86400,
  });
  return token;
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getSession(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(COOKIE_NAME)?.value;
    if (!raw) return null;
    const [payload, sig] = raw.split(".");
    if (!payload || !sig || sign(payload) !== sig) return null;
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed.uid || (parsed.exp && Date.now() > parsed.exp)) return null;

    const user = await db.user.findUnique({
      where: { id: parsed.uid },
      select: { id: true, name: true, email: true, role: true, studentId: true },
    });
    return user ?? null;
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<{ user: SessionUser; error?: never } | { user?: never; error: NextResponse }> {
  const user = await getSession();
  if (!user) {
    return { error: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }
  return { user };
}

export async function requireRole(
  roles: string[]
): Promise<{ user: SessionUser; error?: never } | { user?: never; error: NextResponse }> {
  const res = await requireUser();
  if (res.error) return res;
  if (!roles.includes(res.user.role)) {
    return { error: NextResponse.json({ error: "Forbidden: insufficient role." }, { status: 403 }) };
  }
  return { user: res.user };
}

export function isStaffRole(role: string): boolean {
  return ["staff", "department_staff", "counselor", "admin", "faculty"].includes(role);
}

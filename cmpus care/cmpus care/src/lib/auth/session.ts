import crypto from "crypto";
import { cookies } from "next/headers";
import type { AuthSession, Profile } from "@/types/domain";
import { readDatabase } from "@/lib/database/store";
import { isDemoModeEnabled } from "@/lib/database/supabase";

export const SESSION_COOKIE_NAME = "campuscare_session";

const SESSION_SECRET =
  process.env.CAMPUSCARE_SESSION_SECRET ||
  "campuscare-dev-only-secret-change-in-production-2026";

interface SessionPayload {
  profileId: string;
  role: Profile["role"];
  exp: number;
}

export function signSessionToken(profile: Profile): string {
  const payload: SessionPayload = {
    profileId: profile.id,
    role: profile.role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!payload.profileId || !payload.exp || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(raw);
  if (!payload) return null;

  const db = readDatabase();
  const profile = db.profiles.find((p) => p.id === payload.profileId && p.is_active);
  if (!profile) return null;

  const staffProfile =
    db.staff_profiles.find((s) => s.profile_id === profile.id) ?? null;

  return {
    profile,
    staffProfile,
    isDemoSession: isDemoModeEnabled(),
  };
}

export function getRoleDashboardPath(role: Profile["role"]): string {
  switch (role) {
    case "student":
      return "/student";
    case "faculty":
      return "/faculty";
    case "counselor":
      return "/counselor";
    case "department_staff":
      return "/department";
    case "admin":
      return "/admin";
  }
}

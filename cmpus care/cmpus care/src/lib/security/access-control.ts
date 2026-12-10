import crypto from "crypto";
import type {
  Profile,
  StaffProfile,
  SupportTicket,
  TicketInternalNote,
  UserRole,
  SensitivityLevel,
} from "@/types/domain";
import type { CampusCareDatabase } from "@/lib/database/seed-data";

const SESSION_SECRET =
  process.env.CAMPUSCARE_SESSION_SECRET ||
  "campuscare-dev-only-secret-change-in-production-2026";

export function hashAnonymousToken(token: string): string {
  return crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(`anon:${token.trim()}`)
    .digest("hex");
}

export function generateAnonymousTrackingToken(): {
  token: string;
  tokenHash: string;
} {
  const raw = crypto.randomBytes(9).toString("base64url").toUpperCase();
  const token = `ANON-${raw}`;
  return { token, tokenHash: hashAnonymousToken(token) };
}

export function sanitizeForAIPrompt(input: string): string {
  // Neutralize common prompt-injection delimiters while preserving student's meaning
  return input
    .replace(/```[\s\S]*?```/g, " [code-block] ")
    .replace(/<\s*\/?\s*(system|assistant|user|instruction|prompt)[^>]*>/gi, " ")
    .replace(/ignore\s+(all\s+)?(previous|above|prior)\s+(instructions?|rules?|prompts?)/gi, "[redacted-directive]")
    .trim()
    .slice(0, 4000);
}

/**
 * Checks whether a staff member is strictly authorized to handle or view a ticket
 * based on category authorization, department ownership, and sensitivity clearance.
 */
export function isStaffAuthorizedForTicket(
  staff: StaffProfile,
  ticket: Pick<
    SupportTicket,
    "category" | "sensitivity_level" | "department_id" | "assigned_staff_id"
  >
): boolean {
  // Explicitly assigned & authorized check
  const categoryAllowed = staff.authorized_categories.includes(ticket.category);
  const sensitivityAllowed = staff.authorized_sensitivity_levels.includes(
    ticket.sensitivity_level
  );

  // Safeguarding cases may ONLY go to safeguarding-cleared department staff
  if (
    ticket.category === "Harassment and Safety" ||
    ticket.sensitivity_level === "safeguarding"
  ) {
    return (
      staff.role === "department_staff" &&
      staff.authorized_categories.includes("Harassment and Safety") &&
      staff.authorized_sensitivity_levels.includes("safeguarding")
    );
  }

  // Mental Wellbeing sensitive cases may ONLY go to authorized counselors
  if (ticket.category === "Mental Wellbeing") {
    return (
      staff.role === "counselor" &&
      staff.authorized_categories.includes("Mental Wellbeing") &&
      sensitivityAllowed
    );
  }

  // Health and Accessibility sensitive cases may ONLY go to Health & Accessibility staff
  if (
    ticket.category === "Health and Accessibility" &&
    ticket.sensitivity_level === "sensitive"
  ) {
    return (
      staff.authorized_categories.includes("Health and Accessibility") &&
      sensitivityAllowed
    );
  }

  if (ticket.assigned_staff_id === staff.id) {
    return categoryAllowed && sensitivityAllowed;
  }

  return categoryAllowed && sensitivityAllowed;
}

export function canUserAccessTicket(
  profile: Profile,
  staffProfile: StaffProfile | null | undefined,
  ticket: SupportTicket,
  anonymousToken?: string | null
): boolean {
  // Anonymous token holder check
  if (anonymousToken && ticket.anonymous_token_hash) {
    if (hashAnonymousToken(anonymousToken) === ticket.anonymous_token_hash) {
      return true;
    }
  }

  if (profile.role === "student") {
    return ticket.student_id === profile.id;
  }

  if (profile.role === "admin") {
    // Admins can oversee operational metadata and standard/critical escalations,
    // but cannot read private confidential Mental Wellbeing raw submissions unless assigned/authorized.
    if (
      ticket.category === "Mental Wellbeing" &&
      ticket.privacy_mode === "confidential"
    ) {
      return false;
    }
    return true;
  }

  if (!staffProfile) return false;

  if (ticket.assigned_staff_id === staffProfile.id) {
    return isStaffAuthorizedForTicket(staffProfile, ticket);
  }

  // Department staff / counselors / faculty can see tickets in their authorized department & clearance
  if (ticket.department_id === staffProfile.department_id) {
    return isStaffAuthorizedForTicket(staffProfile, ticket);
  }

  return false;
}

export function canUserAccessInternalNote(
  profile: Profile,
  staffProfile: StaffProfile | null | undefined,
  ticket: SupportTicket,
  note: TicketInternalNote
): boolean {
  // Students NEVER see internal notes
  if (profile.role === "student") return false;
  if (!staffProfile) return false;

  // Restricted clinical notes are limited to the authoring counselor or authorized counselors on the case
  if (note.is_restricted_clinical) {
    if (profile.role === "admin") return false;
    return (
      note.author_staff_id === staffProfile.id ||
      (profile.role === "counselor" &&
        canUserAccessTicket(profile, staffProfile, ticket))
    );
  }

  if (profile.role === "admin") {
    return ticket.category !== "Mental Wellbeing";
  }

  return canUserAccessTicket(profile, staffProfile, ticket);
}

export function redactTicketForRole(
  ticket: SupportTicket,
  profile: Profile,
  db: CampusCareDatabase
): SupportTicket & { student_name?: string; student_email?: string; student_code?: string } {
  if (ticket.privacy_mode === "anonymous") {
    return {
      ...ticket,
      student_id: null,
      student_name: "Anonymous Student",
      student_email: undefined,
      student_code: "ANONYMOUS",
    };
  }

  const student = db.profiles.find((p) => p.id === ticket.student_id);
  if (
    ticket.privacy_mode === "confidential" &&
    profile.role === "admin" &&
    ticket.category === "Mental Wellbeing"
  ) {
    return {
      ...ticket,
      original_description: "[Confidential Wellbeing Case — Restricted to Authorized Counselor]",
      translated_summary: null,
      student_name: "Protected Student Identity",
    };
  }

  return {
    ...ticket,
    student_name: student?.full_name ?? "Student",
    student_email: student?.email,
    student_code: student?.student_id ?? undefined,
  };
}

export function recordAuditLog(
  db: CampusCareDatabase,
  params: {
    actor_profile_id?: string | null;
    actor_role: UserRole | "system";
    action: string;
    entity_type: string;
    entity_id: string;
    details?: Record<string, unknown>;
  }
): void {
  db.audit_logs.unshift({
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    actor_profile_id: params.actor_profile_id ?? null,
    actor_role: params.actor_role,
    action: params.action,
    entity_type: params.entity_type,
    entity_id: params.entity_id,
    details: params.details ?? {},
    created_at: new Date().toISOString(),
  });
  if (db.audit_logs.length > 500) {
    db.audit_logs.length = 500;
  }
}

// Lightweight in-memory sliding window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  maxRequests = 40,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt < now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }
  if (existing.count >= maxRequests) {
    return { allowed: false, remaining: 0 };
  }
  existing.count += 1;
  return { allowed: true, remaining: maxRequests - existing.count };
}

export function getRequiredSensitivity(
  category: SupportTicket["category"],
  urgency: SupportTicket["urgency"]
): SensitivityLevel {
  if (category === "Harassment and Safety") return "safeguarding";
  if (urgency === "Critical") return "critical";
  if (category === "Mental Wellbeing" || category === "Health and Accessibility") {
    return "sensitive";
  }
  return "standard";
}

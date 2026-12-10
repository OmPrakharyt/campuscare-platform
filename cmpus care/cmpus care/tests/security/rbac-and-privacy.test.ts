import { describe, expect, it } from "vitest";
import { createSeedDatabase } from "@/lib/database/seed-data";
import {
  canUserAccessInternalNote,
  canUserAccessTicket,
  generateAnonymousTrackingToken,
  hashAnonymousToken,
  isStaffAuthorizedForTicket,
} from "@/lib/security/access-control";
import { processOverdueTickets } from "@/lib/routing/escalation";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { NextRequest } from "next/server";

describe("Security, RBAC, Confidentiality & Escalation Policies", () => {
  it("prevents public users from self-registering as admin, counselor, or faculty", async () => {
    for (const forbiddenRole of ["admin", "counselor", "faculty", "department_staff"]) {
      const req = new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: "Attacker User",
          email: "attacker@campus.edu.example",
          password: "Password123!",
          student_id: "CC9999",
          department: "CSE",
          course: "BTech",
          semester: "1st",
          role: forbiddenRole,
        }),
      });
      const res = await registerPost(req);
      expect(res.status).toBe(403);
    }
  });

  it("strictly blocks faculty, IT staff, and admins from reading confidential counselor clinical notes", () => {
    const db = createSeedDatabase();
    const wellbeingTicket = db.support_tickets.find((t) => t.id === "tkt-4")!;
    const clinicalNote = db.ticket_internal_notes.find((n) => n.ticket_id === "tkt-4")!;

    const student = db.profiles.find((p) => p.id === "prof-stu-3")!;
    const faculty = db.profiles.find((p) => p.id === "prof-fac-1")!;
    const facultyStaff = db.staff_profiles.find((s) => s.profile_id === faculty.id)!;
    const admin = db.profiles.find((p) => p.role === "admin")!;
    const adminStaff = db.staff_profiles.find((s) => s.profile_id === admin.id)!;
    const counselor = db.profiles.find((p) => p.id === "prof-coun-1")!;
    const counselorStaff = db.staff_profiles.find((s) => s.profile_id === counselor.id)!;

    expect(canUserAccessInternalNote(student, null, wellbeingTicket, clinicalNote)).toBe(false);
    expect(canUserAccessInternalNote(faculty, facultyStaff, wellbeingTicket, clinicalNote)).toBe(false);
    expect(canUserAccessInternalNote(admin, adminStaff, wellbeingTicket, clinicalNote)).toBe(false);
    expect(canUserAccessInternalNote(counselor, counselorStaff, wellbeingTicket, clinicalNote)).toBe(
      true
    );
  });

  it("blocks unauthorized staff from accessing safeguarding or other students' tickets", () => {
    const db = createSeedDatabase();
    const safeguardingTicket = db.support_tickets.find((t) => t.id === "tkt-5")!;
    const rahul = db.profiles.find((p) => p.id === "prof-stu-rahul")!;
    const itStaff = db.staff_profiles.find((s) => s.id === "staff-it-1")!;
    const itProfile = db.profiles.find((p) => p.id === itStaff.profile_id)!;
    const safeStaff = db.staff_profiles.find((s) => s.id === "staff-safe-1")!;
    const safeProfile = db.profiles.find((p) => p.id === safeStaff.profile_id)!;

    expect(canUserAccessTicket(rahul, null, safeguardingTicket)).toBe(false);
    expect(canUserAccessTicket(itProfile, itStaff, safeguardingTicket)).toBe(false);
    expect(isStaffAuthorizedForTicket(itStaff, safeguardingTicket)).toBe(false);
    expect(canUserAccessTicket(safeProfile, safeStaff, safeguardingTicket)).toBe(true);
  });

  it("verifies anonymous tracking tokens via HMAC hash without exposing identity", () => {
    const { token, tokenHash } = generateAnonymousTrackingToken();
    expect(token.startsWith("ANON-")).toBe(true);
    expect(hashAnonymousToken(token)).toBe(tokenHash);
    expect(hashAnonymousToken("ANON-WRONG")).not.toBe(tokenHash);
  });

  it("automatically escalates overdue unaccepted tickets via server-side SLA processor", () => {
    const db = createSeedDatabase();
    const ticket = db.support_tickets.find((t) => t.id === "tkt-2")!;
    ticket.status = "assigned";
    ticket.sla_due_at = new Date(Date.now() - 3600 * 1000).toISOString(); // 1h overdue

    const escalations = processOverdueTickets(db);
    expect(escalations.length).toBeGreaterThanOrEqual(1);
    expect(escalations.some((e) => e.ticket_id === "tkt-2")).toBe(true);
    expect(ticket.status).toBe("escalated");
  });
});

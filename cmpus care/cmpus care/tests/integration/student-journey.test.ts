import { describe, expect, it } from "vitest";
import { createSupportTicketWithRouting } from "@/services/ticket-service";
import { readDatabase, resetDemoDatabase } from "@/lib/database/store";

describe("End-to-End Hackathon Demo Journey (Rahul Sharma)", () => {
  it("routes Rahul's math + attendance + exam concern to Academic Mentoring, logs history & notifications", async () => {
    const db = resetDemoDatabase();
    const rahul = db.profiles.find((p) => p.id === "prof-stu-rahul")!;

    const result = await createSupportTicketWithRouting({
      session: { profile: rahul, staffProfile: null, isDemoSession: true },
      description:
        "I am struggling to understand mathematics, my attendance is decreasing and I am worried about my examinations.",
      preferredLanguage: "en",
      privacyMode: "identified",
    });

    expect(result.ticket.ticket_number).toMatch(/^CC-2026-\d+$/);
    expect(["Academic Support", "Attendance and Examination"]).toContain(result.ticket.category);
    expect(result.ticket.assigned_staff_id).toBeTruthy();
    expect(result.assignedStaffName).toBeTruthy();

    const updatedDb = readDatabase();
    const rahulNotifs = updatedDb.notifications.filter(
      (n) => n.recipient_profile_id === rahul.id && n.ticket_id === result.ticket.id
    );
    expect(rahulNotifs.length).toBeGreaterThanOrEqual(1);

    const history = updatedDb.ticket_status_history.filter(
      (h) => h.ticket_id === result.ticket.id
    );
    expect(history.map((h) => h.to_status)).toEqual(
      expect.arrayContaining(["submitted", "analyzed", "assigned"])
    );
  });

  it("supports anonymous reporting with secure token and zero student_id stored", async () => {
    resetDemoDatabase();
    const result = await createSupportTicketWithRouting({
      session: null,
      description: "Someone in the senior hostel wing is threatening juniors with ragging.",
      preferredLanguage: "en",
      privacyMode: "anonymous",
    });

    expect(result.ticket.student_id).toBeNull();
    expect(result.ticket.privacy_mode).toBe("anonymous");
    expect(result.anonymousTrackingToken).toMatch(/^ANON-/);
    expect(result.ticket.category).toBe("Harassment and Safety");
    expect(result.departmentName).toContain("Safeguarding");
  });
});

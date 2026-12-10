import crypto from "crypto";
import type { EscalationRecord, SupportTicket } from "@/types/domain";
import type { CampusCareDatabase } from "@/lib/database/seed-data";
import { createNotification } from "@/lib/notifications/service";
import { recordAuditLog } from "@/lib/security/access-control";

/**
 * Escalates a ticket safely without leaking restricted clinical content to unauthorized staff.
 */
export function triggerTicketEscalation(
  db: CampusCareDatabase,
  ticket: SupportTicket,
  params: {
    reason: string;
    triggeredBy: EscalationRecord["triggered_by"];
    fromStaffId?: string | null;
    level?: 1 | 2 | 3;
  }
): EscalationRecord {
  const dept = db.departments.find((d) => d.id === ticket.department_id);
  const level = params.level ?? (ticket.urgency === "Critical" ? 2 : 1);

  // Determine authorized supervisor recipient
  let targetStaffId: string | null = dept?.coordinator_staff_id ?? null;
  let targetRole = dept ? `${dept.name} Coordinator` : "Department Coordinator";

  if (ticket.category === "Harassment and Safety") {
    const safeLead = db.staff_profiles.find(
      (s) => s.department_id === "dept-safe" && s.is_available
    );
    targetStaffId = safeLead?.id ?? targetStaffId;
    targetRole = "Chief Safeguarding Officer";
  } else if (ticket.category === "Mental Wellbeing") {
    const counLead = db.staff_profiles.find(
      (s) => s.department_id === "dept-well" && s.role === "counselor" && s.is_available
    );
    targetStaffId = counLead?.id ?? targetStaffId;
    targetRole = "Lead Campus Counselor";
  } else if (level >= 2) {
    const adminStaff = db.staff_profiles.find((s) => s.role === "admin");
    targetStaffId = adminStaff?.id ?? targetStaffId;
    targetRole = "Dean of Student Support";
  }

  const record: EscalationRecord = {
    id: `esc-${crypto.randomUUID().slice(0, 8)}`,
    ticket_id: ticket.id,
    reason: params.reason,
    escalation_level: level,
    from_staff_id: params.fromStaffId ?? ticket.assigned_staff_id ?? null,
    escalated_to_role: targetRole,
    escalated_to_staff_id: targetStaffId,
    triggered_by: params.triggeredBy,
    status: "open",
    created_at: new Date().toISOString(),
  };

  db.escalation_records.unshift(record);
  ticket.status = "escalated";
  ticket.updated_at = new Date().toISOString();

  db.ticket_status_history.push({
    id: `hist-${crypto.randomUUID().slice(0, 8)}`,
    ticket_id: ticket.id,
    from_status: ticket.status,
    to_status: "escalated",
    changed_by_label: "Escalation Policy Engine",
    note: `Escalated (Level ${level}) to ${targetRole}: ${params.reason}`,
    created_at: new Date().toISOString(),
  });

  if (targetStaffId) {
    const staffProfile = db.staff_profiles.find((s) => s.id === targetStaffId);
    if (staffProfile) {
      createNotification(db, {
        recipientProfileId: staffProfile.profile_id,
        ticketId: ticket.id,
        eventType: "request_escalated",
        title: `Escalation Alert: ${ticket.ticket_number}`,
        previewText: `Level ${level} escalation requires authorized review (${ticket.urgency} priority).`,
        actionUrl:
          staffProfile.role === "counselor"
            ? "/counselor"
            : staffProfile.role === "faculty"
              ? "/faculty"
              : "/department",
      });
    }
  }

  if (ticket.student_id) {
    createNotification(db, {
      recipientProfileId: ticket.student_id,
      ticketId: ticket.id,
      eventType: "request_escalated",
      title: `Priority Update on ${ticket.ticket_number}`,
      previewText: "Your request has been prioritized with a senior coordinator for timely support.",
      actionUrl: `/requests/${ticket.id}`,
    });
  }

  recordAuditLog(db, {
    actor_role: "system",
    action: "TICKET_ESCALATED",
    entity_type: "support_ticket",
    entity_id: ticket.id,
    details: { level, triggeredBy: params.triggeredBy, targetRole },
  });

  return record;
}

/**
 * Server-side SLA processor: checks open unaccepted tickets past sla_due_at
 * and escalates them automatically without browser timers.
 */
export function processOverdueTickets(db: CampusCareDatabase): EscalationRecord[] {
  const nowMs = Date.now();
  const created: EscalationRecord[] = [];

  for (const ticket of db.support_tickets) {
    if (
      ["assigned", "pending_review", "analyzed"].includes(ticket.status) &&
      ticket.sla_due_at &&
      new Date(ticket.sla_due_at).getTime() < nowMs
    ) {
      const alreadyEscalated = db.escalation_records.some(
        (e) => e.ticket_id === ticket.id && e.status === "open"
      );
      if (!alreadyEscalated) {
        const esc = triggerTicketEscalation(db, ticket, {
          reason: "Response target window elapsed without staff acceptance.",
          triggeredBy: "auto_sla",
          level: 1,
        });
        created.push(esc);
      }
    }
  }

  return created;
}

import crypto from "crypto";
import type { AppNotification, SupportTicket } from "@/types/domain";
import type { CampusCareDatabase } from "@/lib/database/seed-data";

/**
 * Privacy-preserving notification service:
 * Never puts raw confidential complaint text inside notification previews.
 */
export function createNotification(
  db: CampusCareDatabase,
  params: {
    recipientProfileId: string;
    ticketId?: string | null;
    eventType: AppNotification["event_type"];
    title: string;
    previewText: string;
    actionUrl: string;
  }
): AppNotification {
  const notif: AppNotification = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    recipient_profile_id: params.recipientProfileId,
    ticket_id: params.ticketId ?? null,
    event_type: params.eventType,
    title: params.title,
    preview_text: params.previewText,
    action_url: params.actionUrl,
    is_read: false,
    created_at: new Date().toISOString(),
  };
  db.notifications.unshift(notif);
  return notif;
}

export function notifyTicketParticipants(
  db: CampusCareDatabase,
  ticket: SupportTicket,
  eventType: AppNotification["event_type"],
  customTitle?: string,
  customPreview?: string
) {
  const actionUrl = `/requests/${ticket.id}`;

  if (ticket.student_id) {
    const titleMap: Record<AppNotification["event_type"], string> = {
      request_submitted: `Request ${ticket.ticket_number} Received`,
      request_assigned: `Request ${ticket.ticket_number} Assigned`,
      request_accepted: `Specialist Accepted ${ticket.ticket_number}`,
      staff_message: `New Support Reply on ${ticket.ticket_number}`,
      info_requested: `More Details Requested on ${ticket.ticket_number}`,
      appointment_booked: `Appointment Scheduled (${ticket.ticket_number})`,
      appointment_changed: `Appointment Updated (${ticket.ticket_number})`,
      request_escalated: `Priority Review on ${ticket.ticket_number}`,
      request_resolved: `Request ${ticket.ticket_number} Resolved`,
    };
    const previewMap: Record<AppNotification["event_type"], string> = {
      request_submitted: "We have safely received your concern and matched it with support.",
      request_assigned: "An authorized campus specialist has been matched to your request.",
      request_accepted: "Your assigned specialist is reviewing and preparing next steps.",
      staff_message: "You have a new message inside your secure CampusCare thread.",
      info_requested: "Your specialist asked a quick clarifying question to help you faster.",
      appointment_booked: "A support session has been scheduled. View details in Appointments.",
      appointment_changed: "Your scheduled support session details were updated.",
      request_escalated: "Your request was prioritized for supervisor coordination.",
      request_resolved: "Your support request was marked resolved. Share feedback anytime.",
    };

    createNotification(db, {
      recipientProfileId: ticket.student_id,
      ticketId: ticket.id,
      eventType,
      title: customTitle ?? titleMap[eventType],
      previewText: customPreview ?? previewMap[eventType],
      actionUrl,
    });
  }
}

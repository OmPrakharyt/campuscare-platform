import crypto from "crypto";
import type {
  AIAnalysisResult,
  AuthSession,
  PrivacyMode,
  SupportCategory,
  SupportTicket,
  SupportedLanguage,
  UrgencyLevel,
} from "@/types/domain";
import { SLA_HOURS_BY_URGENCY } from "@/config/constants";
import { getAIProvider } from "@/lib/ai/provider";
import { routeSupportRequest, createAssignmentRecord } from "@/lib/routing/engine";
import { triggerTicketEscalation } from "@/lib/routing/escalation";
import { createNotification, notifyTicketParticipants } from "@/lib/notifications/service";
import {
  generateAnonymousTrackingToken,
  getRequiredSensitivity,
  recordAuditLog,
} from "@/lib/security/access-control";
import { updateDatabase } from "@/lib/database/store";

export async function createSupportTicketWithRouting(params: {
  session: AuthSession | null;
  description: string;
  preferredLanguage: SupportedLanguage;
  privacyMode: PrivacyMode;
  selectedCategory?: SupportCategory;
  selectedUrgency?: UrgencyLevel;
  studentRequestedHuman?: boolean;
  attachmentNames?: string[];
  clarificationResponse?: string;
  precomputedAnalysis?: AIAnalysisResult;
}): Promise<{
  ticket: SupportTicket;
  analysis: AIAnalysisResult;
  anonymousTrackingToken?: string;
  departmentName: string;
  assignedStaffName?: string;
}> {
  const combinedDescription = params.clarificationResponse
    ? `${params.description}\n\n[Additional context]: ${params.clarificationResponse}`
    : params.description;

  const provider = getAIProvider();
  const analysis =
    params.precomputedAnalysis ??
    (await provider.analyzeConcern({
      description: combinedDescription,
      preferredLanguage: params.preferredLanguage,
    }));

  const finalCategory = params.selectedCategory ?? analysis.category;
  const finalUrgency =
    analysis.urgency === "Critical"
      ? "Critical"
      : (params.selectedUrgency ?? analysis.urgency);

  const sensitivity = getRequiredSensitivity(finalCategory, finalUrgency);

  const effectiveAnalysis: AIAnalysisResult = {
    ...analysis,
    category: finalCategory,
    urgency: finalUrgency,
    sensitivity_level: sensitivity,
    requires_human_review:
      analysis.requires_human_review ||
      Boolean(params.studentRequestedHuman) ||
      sensitivity !== "standard" ||
      finalUrgency === "Critical" ||
      finalCategory === "Other / Unclassified",
  };

  let anonymousToken: string | undefined;
  let anonymousTokenHash: string | null = null;
  if (params.privacyMode === "anonymous") {
    const generated = generateAnonymousTrackingToken();
    anonymousToken = generated.token;
    anonymousTokenHash = generated.tokenHash;
  }

  const now = new Date().toISOString();
  const slaHours = SLA_HOURS_BY_URGENCY[finalUrgency];
  const slaDueAt = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();

  return updateDatabase((db) => {
    const routing = routeSupportRequest(db, effectiveAnalysis, params.preferredLanguage);
    const ticketNumber = `CC-2026-${1032 + db.support_tickets.length}`;
    const ticketId = `tkt-${crypto.randomUUID().slice(0, 8)}`;

    const initialStatus = routing.requiresHumanReview && !routing.assignedStaff
      ? "pending_review"
      : routing.assignedStaff
        ? "assigned"
        : "pending_review";

    const ticket: SupportTicket = {
      id: ticketId,
      ticket_number: ticketNumber,
      student_id: params.privacyMode === "anonymous" ? null : (params.session?.profile.id ?? null),
      anonymous_token_hash: anonymousTokenHash,
      privacy_mode: params.privacyMode,
      original_description: combinedDescription,
      translated_summary: effectiveAnalysis.translated_summary ?? null,
      detected_language: effectiveAnalysis.detected_language,
      preferred_language: params.preferredLanguage,
      category: finalCategory,
      subcategory: effectiveAnalysis.subcategory,
      urgency: finalUrgency,
      sensitivity_level: sensitivity,
      status: initialStatus,
      department_id: routing.department.id,
      assigned_staff_id: routing.assignedStaff?.id ?? null,
      requires_human_review: routing.requiresHumanReview,
      human_reviewed: false,
      student_requested_human: Boolean(params.studentRequestedHuman),
      emergency_acknowledged: finalUrgency === "Critical",
      sla_due_at: slaDueAt,
      first_response_at: null,
      resolved_at: null,
      created_at: now,
      updated_at: now,
    };

    db.support_tickets.unshift(ticket);

    db.ticket_ai_analysis.unshift({
      id: `ai-${crypto.randomUUID().slice(0, 8)}`,
      ticket_id: ticketId,
      provider: effectiveAnalysis.provider,
      model: effectiveAnalysis.model ?? "campuscare-triage-v1",
      recommended_category: analysis.category,
      recommended_subcategory: analysis.subcategory,
      recommended_urgency: analysis.urgency,
      recommended_department: analysis.suggested_department,
      suggested_action: analysis.suggested_action,
      reason: analysis.reason,
      confidence: analysis.confidence,
      requires_human_review: effectiveAnalysis.requires_human_review,
      clarification_needed: analysis.clarification_needed,
      clarification_question: analysis.clarification_question ?? null,
      raw_validated_json: effectiveAnalysis as unknown as Record<string, unknown>,
      human_override_category:
        params.selectedCategory && params.selectedCategory !== analysis.category
          ? params.selectedCategory
          : null,
      human_override_urgency:
        params.selectedUrgency && params.selectedUrgency !== analysis.urgency
          ? params.selectedUrgency
          : null,
      override_reason:
        params.selectedCategory && params.selectedCategory !== analysis.category
          ? "Student selected preferred category during confirmation."
          : null,
      created_at: now,
    });

    const assignment = createAssignmentRecord({
      ticketId,
      departmentId: routing.department.id,
      staffId: routing.assignedStaff?.id ?? null,
      assignedByType: "system_routing",
      assignedByProfileId: params.session?.profile.id ?? null,
      reason: routing.assignmentReason,
    });
    db.ticket_assignments.unshift(assignment);

    if (routing.assignedStaff) {
      routing.assignedStaff.current_active_cases += 1;
    }

    db.ticket_status_history.push(
      {
        id: `hist-${crypto.randomUUID().slice(0, 8)}`,
        ticket_id: ticketId,
        from_status: null,
        to_status: "submitted",
        changed_by_profile_id:
          params.privacyMode === "anonymous" ? null : params.session?.profile.id,
        changed_by_label:
          params.privacyMode === "anonymous"
            ? "Anonymous Student"
            : (params.session?.profile.full_name ?? "Student"),
        note: "Support request safely submitted.",
        created_at: now,
      },
      {
        id: `hist-${crypto.randomUUID().slice(0, 8)}`,
        ticket_id: ticketId,
        from_status: "submitted",
        to_status: "analyzed",
        changed_by_label: "CampusCare AI Triage",
        note: `Identified ${finalCategory} (${finalUrgency} priority) → ${routing.department.name}.`,
        created_at: now,
      },
      {
        id: `hist-${crypto.randomUUID().slice(0, 8)}`,
        ticket_id: ticketId,
        from_status: "analyzed",
        to_status: initialStatus,
        changed_by_label: "Smart Routing Engine",
        note: routing.assignmentReason,
        created_at: now,
      }
    );

    if (params.attachmentNames && params.attachmentNames.length > 0) {
      for (const fileName of params.attachmentNames) {
        db.attachment_metadata.push({
          id: `att-${crypto.randomUUID().slice(0, 8)}`,
          ticket_id: ticketId,
          uploaded_by_profile_id:
            params.privacyMode === "anonymous" ? null : params.session?.profile.id,
          file_name: fileName,
          mime_type: "application/octet-stream",
          size_bytes: 1024,
          storage_path: `ticket-attachments/${ticketId}/${fileName}`,
          is_sensitive: sensitivity !== "standard",
          created_at: now,
        });
      }
    }

    // Notifications (privacy-safe)
    notifyTicketParticipants(db, ticket, "request_submitted");
    if (routing.assignedStaff) {
      createNotification(db, {
        recipientProfileId: routing.assignedStaff.profile_id,
        ticketId,
        eventType: "request_assigned",
        title: `New Case Assigned: ${ticketNumber}`,
        previewText: `${finalCategory} (${finalUrgency} priority) requires your attention.`,
        actionUrl:
          routing.assignedStaff.role === "counselor"
            ? "/counselor"
            : routing.assignedStaff.role === "faculty"
              ? "/faculty"
              : "/department",
      });
    }

    // Critical concerns automatically trigger designated human escalation record
    if (finalUrgency === "Critical") {
      triggerTicketEscalation(db, ticket, {
        reason: "Critical urgency or immediate safety signal detected during triage.",
        triggeredBy: "critical_safety",
        fromStaffId: routing.assignedStaff?.id ?? null,
        level: 2,
      });
    }

    recordAuditLog(db, {
      actor_profile_id:
        params.privacyMode === "anonymous" ? null : params.session?.profile.id,
      actor_role: params.session?.profile.role ?? "student",
      action: "CREATE_SUPPORT_TICKET",
      entity_type: "support_ticket",
      entity_id: ticketId,
      details: {
        ticket_number: ticketNumber,
        category: finalCategory,
        urgency: finalUrgency,
        privacy_mode: params.privacyMode,
        department_code: routing.department.code,
        requires_human_review: routing.requiresHumanReview,
      },
    });

    const assignedStaffName = routing.assignedStaff
      ? db.profiles.find((p) => p.id === routing.assignedStaff?.profile_id)?.full_name
      : undefined;

    return {
      ticket,
      analysis: effectiveAnalysis,
      anonymousTrackingToken: anonymousToken,
      departmentName: routing.department.name,
      assignedStaffName,
    };
  });
}

import crypto from "crypto";
import type {
  AIAnalysisResult,
  Department,
  StaffProfile,
  SupportedLanguage,
  TicketAssignment,
} from "@/types/domain";
import type { CampusCareDatabase } from "@/lib/database/seed-data";
import { isStaffAuthorizedForTicket } from "@/lib/security/access-control";

export interface RoutingDecision {
  department: Department;
  assignedStaff: StaffProfile | null;
  assignmentReason: string;
  requiresHumanReview: boolean;
  isGeneralTriageFallback: boolean;
  authorized: boolean;
}

/**
 * Smart Routing Engine:
 * Considers category, subcategory, institutional routing rules, department specialization,
 * strict staff authorization, availability, active workload, language match, and urgency.
 */
export function routeSupportRequest(
  db: CampusCareDatabase,
  analysis: AIAnalysisResult,
  preferredLanguage: SupportedLanguage = "en"
): RoutingDecision {
  // 1. Find matching active routing rule ordered by priority_order
  const activeRules = db.routing_rules
    .filter((r) => r.is_active)
    .sort((a, b) => a.priority_order - b.priority_order);

  const matchedRule = activeRules.find((r) => r.category === analysis.category);

  // 2. Resolve target department
  let department =
    (matchedRule &&
      db.departments.find((d) => d.code === matchedRule.target_department_code && d.is_active)) ||
    db.departments.find(
      (d) => d.handles_categories.includes(analysis.category) && d.is_active
    ) ||
    db.departments.find((d) => d.code === "TRIAGE")!;

  const ticketLike = {
    category: analysis.category,
    sensitivity_level: analysis.sensitivity_level,
    department_id: department.id,
    assigned_staff_id: null,
  };

  // 3. Candidate staff must pass STRICT authorization check + belong to department + have capacity
  const scoreCandidate = (staff: StaffProfile): number => {
    let score = 0;
    if (staff.department_id === department.id) score += 50;
    if (staff.is_available) score += 30;
    const loadRatio = staff.current_active_cases / Math.max(1, staff.max_active_cases);
    score += Math.round((1 - Math.min(1, loadRatio)) * 25);

    // Language affinity
    if (
      staff.languages_spoken.includes(preferredLanguage) ||
      staff.languages_spoken.includes(analysis.detected_language)
    ) {
      score += 15;
    }

    // Subcategory specialization affinity
    const subLower = analysis.subcategory.toLowerCase();
    const specHit = staff.specializations.some((spec) =>
      subLower.includes(spec.replace(/_/g, " ")) ||
      analysis.matched_signals.some((sig) =>
        sig.toLowerCase().includes(spec.replace(/_/g, " "))
      )
    );
    if (specHit) score += 20;

    return score;
  };

  // Filter strictly authorized staff in target department
  const departmentCandidates = db.staff_profiles.filter(
    (staff) =>
      staff.department_id === department.id &&
      isStaffAuthorizedForTicket(staff, ticketLike) &&
      staff.is_available &&
      staff.current_active_cases < staff.max_active_cases
  );

  let chosenStaff: StaffProfile | null = null;
  let isGeneralTriageFallback = false;

  if (departmentCandidates.length > 0) {
    chosenStaff = departmentCandidates.sort((a, b) => scoreCandidate(b) - scoreCandidate(a))[0];
  } else {
    // Try any available authorized staff across campus (never bypass sensitivity/category authorization!)
    const crossDeptAuthorized = db.staff_profiles.filter(
      (staff) =>
        isStaffAuthorizedForTicket(staff, ticketLike) &&
        staff.is_available
    );
    if (crossDeptAuthorized.length > 0) {
      chosenStaff = crossDeptAuthorized.sort((a, b) => scoreCandidate(b) - scoreCandidate(a))[0];
    } else if (analysis.sensitivity_level === "standard") {
      // Only non-sensitive standard cases may fall back to Designated General Triage Officer
      const triageOfficer = db.staff_profiles.find((s) => s.is_general_triage && s.is_available);
      const triageDept = db.departments.find((d) => d.code === "TRIAGE");
      if (triageOfficer && triageDept) {
        department = triageDept;
        chosenStaff = triageOfficer;
        isGeneralTriageFallback = true;
      }
    }
  }

  // Final hard authorization assertion
  const authorized = chosenStaff
    ? isStaffAuthorizedForTicket(chosenStaff, {
        ...ticketLike,
        department_id: department.id,
        assigned_staff_id: chosenStaff.id,
      })
    : department.handles_categories.includes(analysis.category) ||
      department.code === "TRIAGE";

  const staffName = chosenStaff
    ? db.profiles.find((p) => p.id === chosenStaff.profile_id)?.full_name ?? chosenStaff.title
    : null;

  const assignmentReason = chosenStaff
    ? `Routed to ${department.name} → ${staffName} (${chosenStaff.title}) based on authorization, active workload (${chosenStaff.current_active_cases}/${chosenStaff.max_active_cases}), and language match.`
    : `Queued in ${department.name} for authorized coordinator assignment (requires human review).`;

  return {
    department,
    assignedStaff: chosenStaff,
    assignmentReason,
    requiresHumanReview:
      analysis.requires_human_review ||
      Boolean(matchedRule?.require_human_review) ||
      !chosenStaff ||
      isGeneralTriageFallback,
    isGeneralTriageFallback,
    authorized,
  };
}

export function createAssignmentRecord(params: {
  ticketId: string;
  departmentId: string;
  staffId: string | null;
  assignedByType: TicketAssignment["assigned_by_type"];
  assignedByProfileId?: string | null;
  reason: string;
}): TicketAssignment {
  return {
    id: `assign-${crypto.randomUUID().slice(0, 8)}`,
    ticket_id: params.ticketId,
    department_id: params.departmentId,
    staff_id: params.staffId,
    assigned_by_type: params.assignedByType,
    assigned_by_profile_id: params.assignedByProfileId ?? null,
    assignment_reason: params.reason,
    status: "pending",
    created_at: new Date().toISOString(),
  };
}

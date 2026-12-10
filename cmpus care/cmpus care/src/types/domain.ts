export type UserRole =
  | "student"
  | "faculty"
  | "counselor"
  | "department_staff"
  | "admin";

export type SupportCategory =
  | "Academic Support"
  | "Mental Wellbeing"
  | "Financial Assistance"
  | "Career and Placement"
  | "Attendance and Examination"
  | "Harassment and Safety"
  | "Hostel and Accommodation"
  | "Health and Accessibility"
  | "Administrative Assistance"
  | "Technical Support"
  | "Social and Personal Support"
  | "Other / Unclassified";

export type UrgencyLevel = "Low" | "Medium" | "High" | "Critical";

export type PrivacyMode = "identified" | "confidential" | "anonymous";

export type SupportedLanguage = "en" | "hi" | "or" | "mixed";

export type TicketStatus =
  | "submitted"
  | "analyzed"
  | "pending_review"
  | "assigned"
  | "accepted"
  | "in_progress"
  | "appointment_scheduled"
  | "escalated"
  | "resolved"
  | "closed";

export type SensitivityLevel = "standard" | "sensitive" | "safeguarding" | "critical";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  student_id?: string | null;
  department?: string | null;
  course?: string | null;
  semester?: string | null;
  phone?: string | null;
  preferred_language: SupportedLanguage;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  description: string;
  handles_categories: SupportCategory[];
  is_sensitive_unit: boolean;
  sla_target_hours: number;
  coordinator_staff_id?: string | null;
  contact_email: string;
  location: string;
  is_active: boolean;
  created_at: string;
}

export interface StaffProfile {
  id: string;
  profile_id: string;
  department_id: string;
  role: Exclude<UserRole, "student">;
  title: string;
  specializations: string[];
  authorized_categories: SupportCategory[];
  authorized_sensitivity_levels: SensitivityLevel[];
  max_active_cases: number;
  current_active_cases: number;
  is_available: boolean;
  is_general_triage: boolean;
  languages_spoken: SupportedLanguage[];
  created_at: string;
}

export interface AIAnalysisResult {
  category: SupportCategory;
  subcategory: string;
  urgency: UrgencyLevel;
  suggested_department: string;
  suggested_action: string;
  reason: string;
  confidence: number;
  requires_human_review: boolean;
  clarification_needed: boolean;
  clarification_question?: string | null;
  detected_language: SupportedLanguage;
  translated_summary?: string | null;
  sensitivity_level: SensitivityLevel;
  matched_signals: string[];
  provider: "gemini" | "deterministic-fallback";
  model?: string;
}

export interface SupportTicket {
  id: string;
  ticket_number: string;
  student_id?: string | null;
  anonymous_token_hash?: string | null;
  privacy_mode: PrivacyMode;
  original_description: string;
  translated_summary?: string | null;
  detected_language: SupportedLanguage;
  preferred_language: SupportedLanguage;
  category: SupportCategory;
  subcategory: string;
  urgency: UrgencyLevel;
  sensitivity_level: SensitivityLevel;
  status: TicketStatus;
  department_id?: string | null;
  assigned_staff_id?: string | null;
  requires_human_review: boolean;
  human_reviewed: boolean;
  student_requested_human: boolean;
  emergency_acknowledged: boolean;
  sla_due_at?: string | null;
  first_response_at?: string | null;
  resolved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TicketAIAnalysisRecord {
  id: string;
  ticket_id: string;
  provider: string;
  model: string;
  recommended_category: SupportCategory;
  recommended_subcategory: string;
  recommended_urgency: UrgencyLevel;
  recommended_department: string;
  suggested_action: string;
  reason: string;
  confidence: number;
  requires_human_review: boolean;
  clarification_needed: boolean;
  clarification_question?: string | null;
  raw_validated_json: Record<string, unknown>;
  human_override_category?: SupportCategory | null;
  human_override_urgency?: UrgencyLevel | null;
  human_override_department_id?: string | null;
  override_reason?: string | null;
  reviewed_by_staff_id?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export interface TicketAssignment {
  id: string;
  ticket_id: string;
  department_id: string;
  staff_id?: string | null;
  assigned_by_type: "system_routing" | "human_staff" | "escalation";
  assigned_by_profile_id?: string | null;
  assignment_reason: string;
  status: "pending" | "accepted" | "rejected" | "reassigned" | "escalated";
  rejection_reason?: string | null;
  created_at: string;
  responded_at?: string | null;
}

export interface TicketMessage {
  id: string;
  ticket_id: string;
  sender_profile_id?: string | null;
  sender_role: UserRole | "system";
  sender_display_name: string;
  body: string;
  is_clarification_request: boolean;
  created_at: string;
}

export interface TicketInternalNote {
  id: string;
  ticket_id: string;
  author_staff_id: string;
  author_role: Exclude<UserRole, "student">;
  author_name: string;
  note: string;
  is_restricted_clinical: boolean;
  created_at: string;
}

export interface TicketStatusHistory {
  id: string;
  ticket_id: string;
  from_status?: TicketStatus | null;
  to_status: TicketStatus;
  changed_by_profile_id?: string | null;
  changed_by_label: string;
  note: string;
  created_at: string;
}

export interface Appointment {
  id: string;
  ticket_id?: string | null;
  student_id: string;
  staff_id: string;
  department_id: string;
  scheduled_start: string;
  scheduled_end: string;
  timezone: string;
  meeting_type: "in_person" | "video" | "phone";
  location_or_link: string;
  status: "scheduled" | "rescheduled" | "completed" | "cancelled";
  notes?: string | null;
  reminder_sent: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  recipient_profile_id: string;
  ticket_id?: string | null;
  event_type:
    | "request_submitted"
    | "request_assigned"
    | "request_accepted"
    | "staff_message"
    | "info_requested"
    | "appointment_booked"
    | "appointment_changed"
    | "request_escalated"
    | "request_resolved";
  title: string;
  preview_text: string;
  action_url: string;
  is_read: boolean;
  created_at: string;
}

export interface SupportResource {
  id: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  contact_info: string;
  office_hours: string;
  location: string;
  is_emergency: boolean;
  languages: SupportedLanguage[];
  is_active: boolean;
  created_at: string;
}

export interface TicketFeedback {
  id: string;
  ticket_id: string;
  student_id?: string | null;
  rating: number;
  felt_heard: boolean;
  routing_helpful: boolean;
  comment?: string | null;
  created_at: string;
}

export interface RoutingRule {
  id: string;
  name: string;
  category: SupportCategory;
  subcategory_pattern?: string | null;
  target_department_code: string;
  required_staff_role?: Exclude<UserRole, "student"> | null;
  required_specialization?: string | null;
  min_urgency?: UrgencyLevel | null;
  sensitivity_level: SensitivityLevel;
  require_human_review: boolean;
  priority_order: number;
  is_active: boolean;
}

export interface StaffAvailabilitySlot {
  id: string;
  staff_id: string;
  day_of_week: number; // 0-6
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  timezone: string;
  is_active: boolean;
}

export interface CampusAnnouncement {
  id: string;
  title: string;
  body: string;
  audience: "all" | "students" | "staff";
  priority: "info" | "important";
  published_by_name: string;
  is_active: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_profile_id?: string | null;
  actor_role: UserRole | "system";
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface StudentPreferences {
  profile_id: string;
  preferred_language: SupportedLanguage;
  preferred_contact_mode: "in_app" | "email" | "phone";
  email_notifications: boolean;
  appointment_reminders: boolean;
  default_privacy_mode: PrivacyMode;
  reduced_motion: boolean;
  updated_at: string;
}

export interface AttachmentMetadata {
  id: string;
  ticket_id: string;
  uploaded_by_profile_id?: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  is_sensitive: boolean;
  created_at: string;
}

export interface EscalationRecord {
  id: string;
  ticket_id: string;
  reason: string;
  escalation_level: 1 | 2 | 3;
  from_staff_id?: string | null;
  escalated_to_role: string;
  escalated_to_staff_id?: string | null;
  triggered_by: "auto_sla" | "critical_safety" | "staff_manual" | "student_request";
  status: "open" | "acknowledged" | "resolved";
  created_at: string;
}

export interface AuthSession {
  profile: Profile;
  staffProfile?: StaffProfile | null;
  isDemoSession: boolean;
}

-- CampusCare AI — PostgreSQL / Supabase Initial Schema (20 Normalized Tables)
-- Challenge Track 01: Student Triage & Routing

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'counselor', 'department_staff', 'admin')) DEFAULT 'student',
  student_id TEXT UNIQUE,
  department TEXT,
  course TEXT,
  semester TEXT,
  phone TEXT,
  preferred_language TEXT NOT NULL CHECK (preferred_language IN ('en', 'hi', 'or', 'mixed')) DEFAULT 'en',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. departments
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  handles_categories TEXT[] NOT NULL DEFAULT '{}',
  is_sensitive_unit BOOLEAN NOT NULL DEFAULT FALSE,
  sla_target_hours INTEGER NOT NULL DEFAULT 24 CHECK (sla_target_hours > 0),
  coordinator_staff_id UUID,
  contact_email TEXT NOT NULL,
  location TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. staff_profiles
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  role TEXT NOT NULL CHECK (role IN ('faculty', 'counselor', 'department_staff', 'admin')),
  title TEXT NOT NULL,
  specializations TEXT[] NOT NULL DEFAULT '{}',
  authorized_categories TEXT[] NOT NULL DEFAULT '{}',
  authorized_sensitivity_levels TEXT[] NOT NULL DEFAULT '{standard}',
  max_active_cases INTEGER NOT NULL DEFAULT 10 CHECK (max_active_cases > 0),
  current_active_cases INTEGER NOT NULL DEFAULT 0 CHECK (current_active_cases >= 0),
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_general_triage BOOLEAN NOT NULL DEFAULT FALSE,
  languages_spoken TEXT[] NOT NULL DEFAULT '{en}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. support_tickets
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE,
  student_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  anonymous_token_hash TEXT UNIQUE,
  privacy_mode TEXT NOT NULL CHECK (privacy_mode IN ('identified', 'confidential', 'anonymous')) DEFAULT 'identified',
  original_description TEXT NOT NULL,
  translated_summary TEXT,
  detected_language TEXT NOT NULL CHECK (detected_language IN ('en', 'hi', 'or', 'mixed')) DEFAULT 'en',
  preferred_language TEXT NOT NULL CHECK (preferred_language IN ('en', 'hi', 'or', 'mixed')) DEFAULT 'en',
  category TEXT NOT NULL,
  subcategory TEXT NOT NULL,
  urgency TEXT NOT NULL CHECK (urgency IN ('Low', 'Medium', 'High', 'Critical')),
  sensitivity_level TEXT NOT NULL CHECK (sensitivity_level IN ('standard', 'sensitive', 'safeguarding', 'critical')) DEFAULT 'standard',
  status TEXT NOT NULL CHECK (status IN (
    'submitted', 'analyzed', 'pending_review', 'assigned', 'accepted',
    'in_progress', 'appointment_scheduled', 'escalated', 'resolved', 'closed'
  )) DEFAULT 'submitted',
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  assigned_staff_id UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  requires_human_review BOOLEAN NOT NULL DEFAULT FALSE,
  human_reviewed BOOLEAN NOT NULL DEFAULT FALSE,
  student_requested_human BOOLEAN NOT NULL DEFAULT FALSE,
  emergency_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  sla_due_at TIMESTAMPTZ,
  first_response_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ticket_ai_analysis
CREATE TABLE IF NOT EXISTS public.ticket_ai_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  recommended_category TEXT NOT NULL,
  recommended_subcategory TEXT NOT NULL,
  recommended_urgency TEXT NOT NULL CHECK (recommended_urgency IN ('Low', 'Medium', 'High', 'Critical')),
  recommended_department TEXT NOT NULL,
  suggested_action TEXT NOT NULL,
  reason TEXT NOT NULL,
  confidence NUMERIC(4,3) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  requires_human_review BOOLEAN NOT NULL DEFAULT FALSE,
  clarification_needed BOOLEAN NOT NULL DEFAULT FALSE,
  clarification_question TEXT,
  raw_validated_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  human_override_category TEXT,
  human_override_urgency TEXT,
  human_override_department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  override_reason TEXT,
  reviewed_by_staff_id UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. ticket_assignments
CREATE TABLE IF NOT EXISTS public.ticket_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  staff_id UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  assigned_by_type TEXT NOT NULL CHECK (assigned_by_type IN ('system_routing', 'human_staff', 'escalation')),
  assigned_by_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assignment_reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected', 'reassigned', 'escalated')) DEFAULT 'pending',
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ
);

-- 7. ticket_messages
CREATE TABLE IF NOT EXISTS public.ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_role TEXT NOT NULL,
  sender_display_name TEXT NOT NULL,
  body TEXT NOT NULL,
  is_clarification_request BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. ticket_internal_notes
CREATE TABLE IF NOT EXISTS public.ticket_internal_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  author_staff_id UUID NOT NULL REFERENCES public.staff_profiles(id) ON DELETE CASCADE,
  author_role TEXT NOT NULL,
  author_name TEXT NOT NULL,
  note TEXT NOT NULL,
  is_restricted_clinical BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. ticket_status_history
CREATE TABLE IF NOT EXISTS public.ticket_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  changed_by_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_by_label TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. appointments
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES public.support_tickets(id) ON DELETE SET NULL,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  staff_id UUID NOT NULL REFERENCES public.staff_profiles(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  scheduled_start TIMESTAMPTZ NOT NULL,
  scheduled_end TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  meeting_type TEXT NOT NULL CHECK (meeting_type IN ('in_person', 'video', 'phone')) DEFAULT 'in_person',
  location_or_link TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('scheduled', 'rescheduled', 'completed', 'cancelled')) DEFAULT 'scheduled',
  notes TEXT,
  reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_appointment_time CHECK (scheduled_end > scheduled_start)
);

-- 11. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ticket_id UUID REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  preview_text TEXT NOT NULL,
  action_url TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. support_resources
CREATE TABLE IF NOT EXISTS public.support_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  content TEXT NOT NULL,
  contact_info TEXT NOT NULL,
  office_hours TEXT NOT NULL,
  location TEXT NOT NULL,
  is_emergency BOOLEAN NOT NULL DEFAULT FALSE,
  languages TEXT[] NOT NULL DEFAULT '{en}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. feedback
CREATE TABLE IF NOT EXISTS public.feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL UNIQUE REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  felt_heard BOOLEAN NOT NULL DEFAULT TRUE,
  routing_helpful BOOLEAN NOT NULL DEFAULT TRUE,
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. routing_rules
CREATE TABLE IF NOT EXISTS public.routing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory_pattern TEXT,
  target_department_code TEXT NOT NULL REFERENCES public.departments(code) ON DELETE CASCADE,
  required_staff_role TEXT,
  required_specialization TEXT,
  min_urgency TEXT,
  sensitivity_level TEXT NOT NULL DEFAULT 'standard',
  require_human_review BOOLEAN NOT NULL DEFAULT FALSE,
  priority_order INTEGER NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 15. staff_availability
CREATE TABLE IF NOT EXISTS public.staff_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES public.staff_profiles(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 16. campus_announcements
CREATE TABLE IF NOT EXISTS public.campus_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience TEXT NOT NULL CHECK (audience IN ('all', 'students', 'staff')) DEFAULT 'all',
  priority TEXT NOT NULL CHECK (priority IN ('info', 'important')) DEFAULT 'info',
  published_by_name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. student_preferences
CREATE TABLE IF NOT EXISTS public.student_preferences (
  profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  preferred_contact_mode TEXT NOT NULL CHECK (preferred_contact_mode IN ('in_app', 'email', 'phone')) DEFAULT 'in_app',
  email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  appointment_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  default_privacy_mode TEXT NOT NULL CHECK (default_privacy_mode IN ('identified', 'confidential', 'anonymous')) DEFAULT 'identified',
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. attachment_metadata
CREATE TABLE IF NOT EXISTS public.attachment_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  uploaded_by_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  storage_path TEXT NOT NULL,
  is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. escalation_records
CREATE TABLE IF NOT EXISTS public.escalation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  escalation_level INTEGER NOT NULL CHECK (escalation_level IN (1, 2, 3)),
  from_staff_id UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  escalated_to_role TEXT NOT NULL,
  escalated_to_staff_id UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  triggered_by TEXT NOT NULL CHECK (triggered_by IN ('auto_sla', 'critical_safety', 'staff_manual', 'student_request')),
  status TEXT NOT NULL CHECK (status IN ('open', 'acknowledged', 'resolved')) DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_tickets_student_id ON public.support_tickets(student_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON public.support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_department ON public.support_tickets(department_id);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned_staff ON public.support_tickets(assigned_staff_id);
CREATE INDEX IF NOT EXISTS idx_tickets_urgency_created ON public.support_tickets(urgency, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications(recipient_profile_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_staff_time ON public.appointments(staff_id, scheduled_start, scheduled_end);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id, created_at DESC);

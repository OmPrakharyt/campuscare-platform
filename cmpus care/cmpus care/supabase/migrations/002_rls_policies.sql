-- CampusCare AI — Row Level Security Policies & Private Storage Bucket Policies

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_ai_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_internal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachment_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escalation_records ENABLE ROW LEVEL SECURITY;

-- Helper functions to look up current user's profile ID and role safely
CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_staff_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id
  FROM public.staff_profiles s
  JOIN public.profiles p ON p.id = s.profile_id
  WHERE p.auth_user_id = auth.uid()
  LIMIT 1;
$$;

-- Profiles: Users read/update own profile; staff/admin read directory metadata
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth_user_id = auth.uid() OR public.current_user_role() IN ('admin', 'faculty', 'counselor', 'department_staff'));

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid() AND role = (SELECT role FROM public.profiles WHERE auth_user_id = auth.uid()));

-- Prevent public self-registration as privileged roles
CREATE POLICY "profiles_insert_student_only" ON public.profiles
  FOR INSERT WITH CHECK (auth_user_id = auth.uid() AND role = 'student');

-- Public reference tables (authenticated read, admin write)
CREATE POLICY "departments_read_all" ON public.departments FOR SELECT USING (TRUE);
CREATE POLICY "departments_admin_write" ON public.departments FOR ALL USING (public.current_user_role() = 'admin');

CREATE POLICY "resources_read_active" ON public.support_resources FOR SELECT USING (is_active = TRUE OR public.current_user_role() = 'admin');
CREATE POLICY "resources_admin_write" ON public.support_resources FOR ALL USING (public.current_user_role() = 'admin');

CREATE POLICY "announcements_read_active" ON public.campus_announcements FOR SELECT USING (is_active = TRUE OR public.current_user_role() = 'admin');
CREATE POLICY "announcements_admin_write" ON public.campus_announcements FOR ALL USING (public.current_user_role() = 'admin');

-- Support Tickets: strict authorization
-- Students only see their own identified/confidential tickets.
-- Assigned staff see assigned tickets.
-- Counselors see Mental Wellbeing / authorized sensitive tickets.
-- Safeguarding / department staff see their authorized department tickets (excluding Wellbeing unless counselor).
-- Admins see non-restricted ticket metadata (not confidential clinical raw text unless safeguarding/admin policy).
CREATE POLICY "tickets_student_own" ON public.support_tickets
  FOR SELECT USING (student_id = public.current_profile_id());

CREATE POLICY "tickets_staff_authorized" ON public.support_tickets
  FOR SELECT USING (
    assigned_staff_id = public.current_staff_id()
    OR EXISTS (
      SELECT 1 FROM public.staff_profiles sp
      WHERE sp.id = public.current_staff_id()
        AND sp.department_id = support_tickets.department_id
        AND support_tickets.category = ANY(sp.authorized_categories)
        AND support_tickets.sensitivity_level = ANY(sp.authorized_sensitivity_levels)
    )
    OR (
      public.current_user_role() = 'admin'
      AND support_tickets.sensitivity_level IN ('standard', 'critical')
    )
  );

CREATE POLICY "tickets_student_insert" ON public.support_tickets
  FOR INSERT WITH CHECK (
    student_id = public.current_profile_id()
    OR (privacy_mode = 'anonymous' AND student_id IS NULL)
  );

-- Internal Notes: NEVER accessible to students; restricted clinical notes NEVER automatically visible to admins
CREATE POLICY "internal_notes_authorized_staff_only" ON public.ticket_internal_notes
  FOR SELECT USING (
    public.current_user_role() IN ('faculty', 'counselor', 'department_staff', 'admin')
    AND (
      NOT is_restricted_clinical
      OR author_staff_id = public.current_staff_id()
      OR public.current_user_role() = 'counselor'
    )
    AND EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = ticket_internal_notes.ticket_id
        AND (
          t.assigned_staff_id = public.current_staff_id()
          OR EXISTS (
            SELECT 1 FROM public.staff_profiles sp
            WHERE sp.id = public.current_staff_id()
              AND sp.department_id = t.department_id
              AND t.category = ANY(sp.authorized_categories)
          )
        )
    )
  );

CREATE POLICY "internal_notes_insert_staff" ON public.ticket_internal_notes
  FOR INSERT WITH CHECK (
    public.current_user_role() IN ('faculty', 'counselor', 'department_staff', 'admin')
    AND author_staff_id = public.current_staff_id()
  );

-- Ticket Messages: Student sees messages on own tickets; authorized staff see messages on authorized tickets
CREATE POLICY "messages_select_authorized" ON public.ticket_messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = ticket_messages.ticket_id
        AND (
          t.student_id = public.current_profile_id()
          OR t.assigned_staff_id = public.current_staff_id()
          OR (
            public.current_user_role() IN ('counselor', 'department_staff', 'faculty')
            AND EXISTS (
              SELECT 1 FROM public.staff_profiles sp
              WHERE sp.id = public.current_staff_id()
                AND sp.department_id = t.department_id
                AND t.category = ANY(sp.authorized_categories)
            )
          )
        )
    )
  );

-- Notifications: Strictly recipient-only
CREATE POLICY "notifications_own_only" ON public.notifications
  FOR ALL USING (recipient_profile_id = public.current_profile_id());

-- Student Preferences: Strictly owner-only
CREATE POLICY "preferences_own_only" ON public.student_preferences
  FOR ALL USING (profile_id = public.current_profile_id());

-- Appointments: Student or assigned staff
CREATE POLICY "appointments_participant_only" ON public.appointments
  FOR ALL USING (
    student_id = public.current_profile_id()
    OR staff_id = public.current_staff_id()
    OR public.current_user_role() = 'admin'
  );

-- Audit Logs: Admin read-only
CREATE POLICY "audit_logs_admin_select" ON public.audit_logs
  FOR SELECT USING (public.current_user_role() = 'admin');

-- Private Storage Bucket for ticket attachments
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ticket-attachments',
  'ticket-attachments',
  FALSE,
  10485760,
  ARRAY['image/png', 'image/jpeg', 'application/pdf', 'text/plain']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "attachments_private_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'ticket-attachments'
    AND auth.role() = 'authenticated'
  );

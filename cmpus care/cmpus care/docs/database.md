# CampusCare AI — Database Architecture

The PostgreSQL schema (`supabase/migrations/001_initial_schema.sql`) defines **20 normalized tables** with UUID primary keys, foreign-key integrity, check constraints, and performance indexes, paired with Row Level Security policies (`supabase/migrations/002_rls_policies.sql`).

## Tables

1. `profiles` — Students, faculty, counselors, department staff, and admins.
2. `departments` — 12 campus support units with SLA targets and sensitivity flags.
3. `staff_profiles` — Department membership, specializations, authorized categories/sensitivity levels, capacity, and languages spoken.
4. `support_tickets` — Core support requests, privacy mode, original text, translated summary, urgency, sensitivity, status, and SLA timestamps.
5. `ticket_ai_analysis` — Original AI recommendation, confidence, clarification state, and separate human override audit fields.
6. `ticket_assignments` — System/human/escalation routing records and acceptance/rejection reasons.
7. `ticket_messages` — Student-visible conversation threads.
8. `ticket_internal_notes` — Staff-only private notes with `is_restricted_clinical` protection.
9. `ticket_status_history` — Immutable timeline of every status transition.
10. `appointments` — 1:1 sessions with check constraint `scheduled_end > scheduled_start` and server-side overlap prevention.
11. `notifications` — Privacy-safe in-app notification records (no raw confidential text in previews).
12. `support_resources` — Searchable campus directory across 10 categories including 24/7 helplines.
13. `feedback` — Post-resolution student satisfaction and routing helpfulness ratings.
14. `routing_rules` — Configurable category/department/sensitivity rules.
15. `staff_availability` — Weekly specialist office-hour windows.
16. `campus_announcements` — Targeted student/staff campus notices.
17. `audit_logs` — Security and operational audit trail.
18. `student_preferences` — Language, contact mode, default privacy mode, and reduced-motion preferences.
19. `attachment_metadata` — References to private `ticket-attachments` storage bucket objects.
20. `escalation_records` — Level 1–3 critical safety and SLA overdue escalations.

## Security & RLS Highlights

- Public self-registration policy (`profiles_insert_student_only`) enforces `role = 'student'`.
- `ticket_internal_notes` is never readable by students; `is_restricted_clinical` notes are restricted to counselors/authors and hidden from administrators.
- Storage bucket `ticket-attachments` is configured with `public = FALSE` and 10 MB upload limits.

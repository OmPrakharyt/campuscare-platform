-- CampusCare AI — Fictional Demo Seed Script for Supabase PostgreSQL
-- Contains ONLY fictional demo departments, routing rules, resources, and announcements.
-- User accounts should be created via Supabase Auth / admin onboarding script so auth.users UUIDs link cleanly.

INSERT INTO public.departments (code, name, description, handles_categories, is_sensitive_unit, sla_target_hours, contact_email, location)
VALUES
  ('ACAD', 'Academic Mentoring Cell', 'Subject tutoring, coursework guidance, study skills, and faculty mentoring.', ARRAY['Academic Support'], FALSE, 24, 'academic.mentoring@campus.edu.example', 'Academic Block A, Room 204'),
  ('WELL', 'Student Wellbeing & Counseling Center', 'Confidential emotional support, stress management, and professional counseling.', ARRAY['Mental Wellbeing'], TRUE, 4, 'wellbeing@campus.edu.example', 'Wellness Wing, Ground Floor'),
  ('FIN', 'Financial Assistance & Scholarships', 'Scholarships, fee installments, emergency student grants, and education loans.', ARRAY['Financial Assistance'], FALSE, 24, 'finaid@campus.edu.example', 'Admin Building, Counter 3'),
  ('CAREER', 'Career Development & Placement Cell', 'Internships, resume reviews, placement readiness, and career counseling.', ARRAY['Career and Placement'], FALSE, 24, 'placements@campus.edu.example', 'Innovation Center, Floor 2'),
  ('EXAM', 'Attendance & Examination Office', 'Attendance condonation, exam registrations, hall tickets, and re-evaluation.', ARRAY['Attendance and Examination'], FALSE, 12, 'exams@campus.edu.example', 'Exam Cell, Block B'),
  ('SAFE', 'Safeguarding & Anti-Ragging Cell', 'Confidential protection against harassment, bullying, discrimination, and ragging.', ARRAY['Harassment and Safety'], TRUE, 1, 'safeguarding@campus.edu.example', 'Protected Suite 101, Proctor Office'),
  ('HOSTEL', 'Hostel & Residential Life', 'Room maintenance, roommate mediation, mess facilities, and housing allocation.', ARRAY['Hostel and Accommodation'], FALSE, 12, 'hostels@campus.edu.example', 'Hostel Warden Complex'),
  ('HEALTH', 'Campus Health & Accessibility Services', 'Medical clinic referrals, disability accommodations, and assistive learning support.', ARRAY['Health and Accessibility'], TRUE, 4, 'health.access@campus.edu.example', 'Campus Health Center, Gate 2'),
  ('ADMIN_DESK', 'Student Records & Administration', 'Bonafide certificates, ID cards, transcript corrections, and official documentation.', ARRAY['Administrative Assistance'], FALSE, 24, 'registrar@campus.edu.example', 'Main Admin Desk, Hall 1'),
  ('IT_HELP', 'Campus IT & Digital Learning Desk', 'Student portal login, LMS access, institutional email, and Wi-Fi troubleshooting.', ARRAY['Technical Support'], FALSE, 12, 'ithelp@campus.edu.example', 'Computer Center, Floor 1'),
  ('PEER', 'Peer Support & Student Transition', 'First-year adjustment, peer mentorship, clubs, and community belonging.', ARRAY['Social and Personal Support'], FALSE, 24, 'peersupport@campus.edu.example', 'Student Activity Center'),
  ('TRIAGE', 'General Support Triage Desk', 'Human review and warm handoff for unclear, multi-department, or unclassified needs.', ARRAY['Other / Unclassified'], FALSE, 8, 'triage@campus.edu.example', 'Student Hub, Central Atrium')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.routing_rules (name, category, target_department_code, required_staff_role, sensitivity_level, require_human_review, priority_order)
VALUES
  ('Harassment & Safety → Safeguarding Cell', 'Harassment and Safety', 'SAFE', 'department_staff', 'safeguarding', TRUE, 1),
  ('Mental Wellbeing → Authorized Counselors', 'Mental Wellbeing', 'WELL', 'counselor', 'sensitive', TRUE, 2),
  ('Health & Accessibility → Health & Accessibility Team', 'Health and Accessibility', 'HEALTH', 'department_staff', 'sensitive', TRUE, 3),
  ('Academic Support → Academic Mentoring Cell', 'Academic Support', 'ACAD', 'faculty', 'standard', FALSE, 10),
  ('Attendance & Exam → Examination Office', 'Attendance and Examination', 'EXAM', 'faculty', 'standard', FALSE, 11),
  ('Financial Assistance → Financial Aid Cell', 'Financial Assistance', 'FIN', 'department_staff', 'standard', FALSE, 12),
  ('Career & Placement → Career Cell', 'Career and Placement', 'CAREER', 'department_staff', 'standard', FALSE, 13),
  ('Hostel & Accommodation → Hostel Life', 'Hostel and Accommodation', 'HOSTEL', 'department_staff', 'standard', FALSE, 14),
  ('Administrative Assistance → Student Records', 'Administrative Assistance', 'ADMIN_DESK', 'department_staff', 'standard', FALSE, 15),
  ('Technical Support → Campus IT Helpdesk', 'Technical Support', 'IT_HELP', 'department_staff', 'standard', FALSE, 16),
  ('Social & Personal → Peer Support', 'Social and Personal Support', 'PEER', 'faculty', 'standard', FALSE, 17),
  ('Unclassified → General Triage Officer', 'Other / Unclassified', 'TRIAGE', 'department_staff', 'standard', TRUE, 99);

INSERT INTO public.support_resources (title, category, summary, content, contact_info, office_hours, location, is_emergency, languages)
VALUES
  ('Mathematics & Core Subject Peer Tutoring', 'Academic support', 'Drop-in mentoring labs for foundational courses.', 'Open Mon–Fri 2–6 PM at Academic Block A.', 'academic.mentoring@campus.edu.example', 'Mon–Fri, 2:00 PM – 6:00 PM', 'Academic Block A, Room 204', FALSE, ARRAY['en','hi','or']),
  ('Scholarships & Emergency Student Grants', 'Scholarships', 'Guidance on scholarships and emergency fee deferral.', 'Interest-free installment plans and bridge grants available.', 'finaid@campus.edu.example', 'Mon–Fri, 9:30 AM – 5:00 PM', 'Admin Building, Counter 3', FALSE, ARRAY['en','hi','or']),
  ('Confidential Student Wellbeing & Counseling', 'Wellbeing', 'Free confidential 1:1 sessions with licensed counselors.', 'Same-day drop-in support available.', 'wellbeing@campus.edu.example', 'Mon–Sat, 9:00 AM – 6:30 PM', 'Wellness Wing, Ground Floor', FALSE, ARRAY['en','hi','or']),
  ('24/7 Anti-Ragging & Safeguarding Helpline', 'Anti-ragging', 'Confidential protection against ragging, bullying, or harassment.', 'Zero-tolerance safeguarding unit staffed 24/7.', 'safeguarding@campus.edu.example | 1800-180-5522', '24/7 Duty Roster', 'Protected Suite 101', TRUE, ARRAY['en','hi','or']),
  ('Emergency Campus Security & National Helplines', 'Emergency contacts', 'Immediate campus security, 112, and Tele-MANAS 14416.', 'Call Campus Emergency or 112 in immediate danger.', '+91-1800-111-2200 | 112 | 14416', '24/7 Immediate', 'Main Gate Control Room', TRUE, ARRAY['en','hi','or']);

INSERT INTO public.campus_announcements (title, body, audience, priority, published_by_name)
VALUES
  ('Mid-Semester Drop-In Math & Coding Clinics Open', 'Extra evening mentoring sessions are running Mon–Thu (4 PM – 6 PM) in Academic Block A.', 'students', 'info', 'Academic Mentoring Cell'),
  ('Scholarship Renewal Verification Window Extended', 'Students awaiting certificates for state scholarship renewal have until the 25th of this month.', 'all', 'important', 'Financial Assistance Office');

import { z } from "zod";
import {
  SUPPORT_CATEGORIES,
  URGENCY_LEVELS,
} from "@/config/constants";

export const supportCategorySchema = z.enum(
  SUPPORT_CATEGORIES as [string, ...string[]] as [
    "Academic Support",
    "Mental Wellbeing",
    "Financial Assistance",
    "Career and Placement",
    "Attendance and Examination",
    "Harassment and Safety",
    "Hostel and Accommodation",
    "Health and Accessibility",
    "Administrative Assistance",
    "Technical Support",
    "Social and Personal Support",
    "Other / Unclassified",
  ]
);

export const urgencySchema = z.enum(
  URGENCY_LEVELS as [string, ...string[]] as ["Low", "Medium", "High", "Critical"]
);

export const supportedLanguageSchema = z.enum(["en", "hi", "or", "mixed"]);

export const privacyModeSchema = z.enum(["identified", "confidential", "anonymous"]);

export const sensitivityLevelSchema = z.enum([
  "standard",
  "sensitive",
  "safeguarding",
  "critical",
]);

export const aiAnalysisOutputSchema = z.object({
  category: supportCategorySchema,
  subcategory: z.string().min(2).max(120),
  urgency: urgencySchema,
  suggested_department: z.string().min(2).max(120),
  suggested_action: z.string().min(4).max(240),
  reason: z.string().min(6).max(500),
  confidence: z.number().min(0).max(1),
  requires_human_review: z.boolean(),
  clarification_needed: z.boolean(),
  clarification_question: z.string().max(300).nullable().optional(),
  detected_language: supportedLanguageSchema.default("en"),
  translated_summary: z.string().max(600).nullable().optional(),
  sensitivity_level: sensitivityLevelSchema.default("standard"),
  matched_signals: z.array(z.string()).default([]),
});

export const studentRegistrationSchema = z.object({
  full_name: z.string().trim().min(2, "Please enter your full name").max(100),
  email: z.string().trim().email("Please enter a valid institutional email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100),
  student_id: z.string().trim().min(3, "Student ID is required").max(40),
  department: z.string().trim().min(2, "Department is required").max(80),
  course: z.string().trim().min(2, "Course is required").max(80),
  semester: z.string().trim().min(1, "Semester is required").max(20),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const analyzeConcernSchema = z.object({
  description: z
    .string()
    .trim()
    .min(3, "Please tell us a little about what you're going through")
    .max(4000, "Please keep your description under 4000 characters"),
  preferred_language: supportedLanguageSchema.optional().default("en"),
  student_hint_category: supportCategorySchema.optional(),
});

export const createTicketSchema = z.object({
  description: z
    .string()
    .trim()
    .min(5, "Please describe your concern in a few words")
    .max(4000),
  preferred_language: supportedLanguageSchema.default("en"),
  privacy_mode: privacyModeSchema.default("identified"),
  selected_category: supportCategorySchema.optional(),
  selected_urgency: urgencySchema.optional(),
  student_requested_human: z.boolean().default(false),
  preferred_contact_mode: z.enum(["in_app", "email", "phone"]).default("in_app"),
  attachment_names: z.array(z.string().max(200)).max(5).optional().default([]),
  clarification_response: z.string().trim().max(1500).optional(),
});

export const ticketMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(2500),
  is_clarification_request: z.boolean().optional().default(false),
});

export const internalNoteSchema = z.object({
  note: z.string().trim().min(2, "Note cannot be empty").max(3000),
  is_restricted_clinical: z.boolean().optional().default(false),
});

export const overrideTicketSchema = z.object({
  category: supportCategorySchema,
  urgency: urgencySchema,
  department_id: z.string().min(1),
  assigned_staff_id: z.string().optional().nullable(),
  override_reason: z.string().trim().min(4, "Please explain the override reason").max(500),
});

export const createAppointmentSchema = z.object({
  ticket_id: z.string().optional().nullable(),
  student_id: z.string().min(1),
  staff_id: z.string().min(1),
  scheduled_start: z.string().min(1),
  scheduled_end: z.string().min(1),
  timezone: z.string().default("Asia/Kolkata"),
  meeting_type: z.enum(["in_person", "video", "phone"]).default("in_person"),
  location_or_link: z.string().trim().min(2).max(200),
  notes: z.string().trim().max(500).optional(),
});

export const feedbackSchema = z.object({
  ticket_id: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  felt_heard: z.boolean(),
  routing_helpful: z.boolean(),
  comment: z.string().trim().max(1000).optional(),
});

export const assistantChatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  language: supportedLanguageSchema.default("en"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      })
    )
    .max(20)
    .optional()
    .default([]),
});

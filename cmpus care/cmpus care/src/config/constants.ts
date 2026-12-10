import type {
  SupportCategory,
  UrgencyLevel,
  TicketStatus,
  SupportedLanguage,
  SensitivityLevel,
} from "@/types/domain";

export const APP_NAME = "CampusCare AI";
export const APP_TAGLINE = "Your Campus. Your Support. One Connected Platform.";

export const SUPPORT_CATEGORIES: SupportCategory[] = [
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
];

export const SENSITIVE_CATEGORIES: SupportCategory[] = [
  "Mental Wellbeing",
  "Harassment and Safety",
  "Health and Accessibility",
];

export const URGENCY_LEVELS: UrgencyLevel[] = ["Low", "Medium", "High", "Critical"];

export const SLA_HOURS_BY_URGENCY: Record<UrgencyLevel, number> = {
  Critical: 1,
  High: 4,
  Medium: 24,
  Low: 48,
};

export const CATEGORY_SENSITIVITY_MAP: Record<SupportCategory, SensitivityLevel> = {
  "Academic Support": "standard",
  "Mental Wellbeing": "sensitive",
  "Financial Assistance": "standard",
  "Career and Placement": "standard",
  "Attendance and Examination": "standard",
  "Harassment and Safety": "safeguarding",
  "Hostel and Accommodation": "standard",
  "Health and Accessibility": "sensitive",
  "Administrative Assistance": "standard",
  "Technical Support": "standard",
  "Social and Personal Support": "standard",
  "Other / Unclassified": "standard",
};

export const TICKET_STATUS_FLOW: {
  status: TicketStatus;
  label: string;
  description: string;
}[] = [
  { status: "submitted", label: "Submitted", description: "Your request was safely received." },
  { status: "analyzed", label: "Analyzed", description: "CampusCare AI identified the support area." },
  { status: "pending_review", label: "Reviewed", description: "A support coordinator is verifying routing." },
  { status: "assigned", label: "Assigned", description: "Routed to an authorized campus specialist." },
  { status: "accepted", label: "Accepted", description: "Your assigned specialist accepted the case." },
  { status: "in_progress", label: "In Progress", description: "Active support and follow-up underway." },
  { status: "appointment_scheduled", label: "Appointment", description: "A meeting slot has been scheduled." },
  { status: "resolved", label: "Resolved", description: "Support provided and ready for your feedback." },
];

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: "English",
  hi: "हिन्दी (Hindi)",
  or: "ଓଡ଼ିଆ (Odia)",
  mixed: "Multilingual / Mixed",
};

export const EMERGENCY_CONTACTS = [
  {
    name: "Campus 24/7 Safety & Emergency Desk",
    phone: "+91-1800-111-2200",
    availability: "24/7 Immediate Response",
    note: "For physical safety, ragging, or urgent on-campus emergencies",
  },
  {
    name: "National Emergency Helpline",
    phone: "112",
    availability: "24/7 National Emergency",
    note: "Police, fire, or ambulance emergency response",
  },
  {
    name: "Tele-MANAS / National Wellbeing Helpline",
    phone: "14416 / 1800-891-4416",
    availability: "24/7 Free & Confidential",
    note: "Trained mental health support professionals",
  },
  {
    name: "Anti-Ragging National Helpline",
    phone: "1800-180-5522",
    availability: "24/7 UGC Anti-Ragging Cell",
    note: "Confidential reporting and immediate safeguarding",
  },
];

export const CATEGORY_ICONS: Record<SupportCategory, string> = {
  "Academic Support": "BookOpen",
  "Mental Wellbeing": "HeartHandshake",
  "Financial Assistance": "Wallet",
  "Career and Placement": "Briefcase",
  "Attendance and Examination": "CalendarCheck",
  "Harassment and Safety": "ShieldAlert",
  "Hostel and Accommodation": "Building2",
  "Health and Accessibility": "Stethoscope",
  "Administrative Assistance": "FileText",
  "Technical Support": "Laptop",
  "Social and Personal Support": "Users",
  "Other / Unclassified": "HelpCircle",
};

export const DEPARTMENT_CODES = {
  ACADEMIC: "ACAD",
  WELLBEING: "WELL",
  FINANCIAL: "FIN",
  CAREER: "CAREER",
  EXAM: "EXAM",
  SAFEGUARDING: "SAFE",
  HOSTEL: "HOSTEL",
  HEALTH_ACCESS: "HEALTH",
  ADMIN: "ADMIN_DESK",
  IT: "IT_HELP",
  SOCIAL: "PEER",
  TRIAGE: "TRIAGE",
} as const;

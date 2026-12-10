export interface ServiceNowMapping {
  category:
    | "wifi"
    | "hostel"
    | "mess"
    | "transport"
    | "scholarship"
    | "certificate"
    | "resume"
    | "deadline"
    | "library"
    | "fee";
  module: "academic" | "campus" | "career" | "certificate" | "support";
}

const EXCLUDED_CATEGORIES = new Set([
  "wellbeing",
  "counselling",
  "counseling",
  "harassment",
  "health",
  "social",
  "unclassified",
]);

const CATEGORY_MAP: Record<string, ServiceNowMapping> = {
  hostel: { category: "hostel", module: "campus" },
  housing: { category: "hostel", module: "campus" },
  it: { category: "wifi", module: "campus" },
  wifi: { category: "wifi", module: "campus" },
  facilities: { category: "hostel", module: "campus" },
  mess: { category: "mess", module: "campus" },
  dining: { category: "mess", module: "campus" },
  transport: { category: "transport", module: "campus" },
  scholarship: { category: "scholarship", module: "support" },
  financial: { category: "fee", module: "support" },
  fee: { category: "fee", module: "support" },
  certificate: { category: "certificate", module: "certificate" },
  academic: { category: "deadline", module: "academic" },
  deadline: { category: "deadline", module: "academic" },
  library: { category: "library", module: "academic" },
  career: { category: "resume", module: "career" },
  resume: { category: "resume", module: "career" },
};

export function mapCategoryToServiceNow(
  category: string,
  sensitivity?: string,
  priority?: string
): ServiceNowMapping | null {
  const normalized = (category || "").trim().toLowerCase();
  if (!normalized || EXCLUDED_CATEGORIES.has(normalized)) {
    return null;
  }
  if ((sensitivity || "").toLowerCase() === "high" || (sensitivity || "").toLowerCase() === "confidential") {
    return null;
  }
  if ((priority || "").toLowerCase() === "critical") {
    return null;
  }
  return CATEGORY_MAP[normalized] ?? null;
}

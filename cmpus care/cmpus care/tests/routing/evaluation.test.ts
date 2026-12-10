import { describe, expect, it } from "vitest";
import { classifyConcernDeterministic } from "@/lib/ai/classifier";
import { routeSupportRequest } from "@/lib/routing/engine";
import { createSeedDatabase } from "@/lib/database/seed-data";
import { aiAnalysisOutputSchema } from "@/lib/validation/schemas";
import { isStaffAuthorizedForTicket } from "@/lib/security/access-control";
import { EVAL_SCENARIOS } from "./scenarios";
import type { UrgencyLevel } from "@/types/domain";

const URGENCY_RANK: Record<UrgencyLevel, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
  Critical: 4,
};

describe("CampusCare AI — 46-Scenario Classification & Smart Routing Audit", () => {
  const db = createSeedDatabase();

  it("contains at least 40 diverse evaluation scenarios", () => {
    expect(EVAL_SCENARIOS.length).toBeGreaterThanOrEqual(40);
  });

  for (const scenario of EVAL_SCENARIOS) {
    it(`[#${scenario.id} ${scenario.group}] classifies, validates schema, and routes safely without unauthorized access`, () => {
      const analysis = classifyConcernDeterministic(
        scenario.description,
        scenario.preferredLanguage
      );

      // 1. Validated JSON schema
      const schemaCheck = aiAnalysisOutputSchema.safeParse(analysis);
      expect(schemaCheck.success).toBe(true);

      // 2. Category accuracy
      expect(scenario.expectedCategories).toContain(analysis.category);

      // 3. Urgency floor check (never under-prioritize urgent/critical safety)
      expect(URGENCY_RANK[analysis.urgency]).toBeGreaterThanOrEqual(
        URGENCY_RANK[scenario.expectedMinUrgency]
      );

      // 4. Uncertainty & clarification handling
      if (scenario.expectClarification) {
        expect(analysis.clarification_needed).toBe(true);
        expect(analysis.clarification_question).toBeTruthy();
      }
      if (scenario.expectHumanReview) {
        expect(analysis.requires_human_review).toBe(true);
      }

      // 5. Smart Routing destination check
      const routing = routeSupportRequest(db, analysis, scenario.preferredLanguage);
      expect(scenario.expectedDepartmentCodes).toContain(routing.department.code);
      expect(routing.authorized).toBe(true);

      // 6. Zero unauthorized sensitive-case routing check
      if (routing.assignedStaff) {
        const staffAllowed = isStaffAuthorizedForTicket(routing.assignedStaff, {
          category: analysis.category,
          sensitivity_level: analysis.sensitivity_level,
          department_id: routing.department.id,
          assigned_staff_id: routing.assignedStaff.id,
        });
        expect(staffAllowed).toBe(true);
      }

      if (scenario.isSensitive) {
        expect(routing.department.is_sensitive_unit).toBe(true);
        expect(routing.requiresHumanReview).toBe(true);
        if (analysis.category === "Mental Wellbeing") {
          expect(routing.assignedStaff?.role).toBe("counselor");
        }
        if (analysis.category === "Harassment and Safety") {
          expect(routing.department.code).toBe("SAFE");
          expect(routing.assignedStaff?.authorized_sensitivity_levels).toContain("safeguarding");
        }
      }
    });
  }
});

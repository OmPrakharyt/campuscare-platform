# CampusCare AI — Technical Architecture

## 1. System Overview

CampusCare AI follows a modular Next.js App Router architecture separating presentation, API validation, AI triage, smart routing, access control, and persistence.

```
Student / Staff Browser (Next.js App Router + Tailwind CSS)
        │
        ▼  HTTPS / HTTP-Only Signed Session Cookie
Next.js API Route Handlers (/api/*)
  ├── Zod Request Validation (src/lib/validation/schemas.ts)
  ├── RBAC & Privacy Guard (src/lib/security/access-control.ts)
  ├── AI Triage Provider (src/lib/ai/provider.ts)
  │     ├── Google Gemini API (structured JSON + Zod validation)
  │     └── Deterministic Multilingual Fallback (src/lib/ai/classifier.ts)
  ├── Smart Routing Engine (src/lib/routing/engine.ts)
  ├── SLA Escalation Engine (src/lib/routing/escalation.ts)
  └── Persistence Layer
        ├── Supabase PostgreSQL + RLS + Private Storage (production)
        └── Local Persistent Store (.campuscare-data/db.json) (demo/offline)
```

## 2. Responsible AI & Safety Boundaries

1. **Provider Abstraction**: `AIProvider` in `src/lib/ai/provider.ts` isolates Gemini SDK calls behind strict Zod validation (`aiAnalysisOutputSchema`). Malformed or unavailable LLM output automatically falls back to `classifyConcernDeterministic` with `requires_human_review = true`.
2. **Non-Diagnostic Guardrails**: System prompts and deterministic rules explicitly prohibit clinical diagnoses, personality scoring, or inferring risk from student grades or demographics.
3. **Critical Safety Override**: Even if an LLM under-classifies urgency, deterministic safety rules enforce `Critical` urgency and `Harassment and Safety` safeguarding precedence when threats, ragging, assault, or crisis signals appear.
4. **Prompt-Injection Defense**: `sanitizeForAIPrompt()` strips system/assistant XML delimiters, code blocks, and directive overrides before sending student input to an LLM.

## 3. Smart Routing & Human-in-the-Loop

`routeSupportRequest()` evaluates:
1. Active institutional `routing_rules` ordered by `priority_order`.
2. Department specialization (`handles_categories`).
3. Strict staff authorization (`isStaffAuthorizedForTicket`) verifying both category clearance and sensitivity clearance (`standard`, `sensitive`, `safeguarding`, `critical`).
4. Staff availability (`is_available`) and remaining capacity (`current_active_cases < max_active_cases`).
5. Language affinity (`en`, `hi`, `or`, `mixed`) and subcategory specialization match.
6. Standard ambiguous inputs fall back to the **Designated General Triage Officer** (`TRIAGE`); sensitive/safeguarding inputs NEVER fall back to unauthorized staff.
7. Authorized staff can override AI category, urgency, department, or assignee with a mandatory recorded `override_reason`, preserving the original AI recommendation alongside the human decision.

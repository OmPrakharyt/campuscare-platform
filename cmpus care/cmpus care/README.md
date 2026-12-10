# CampusCare AI

**Your Campus. Your Support. One Connected Platform.**

> **Challenge Track 01 – Student Triage & Routing**: *"Help students reach the right support quickly."*

CampusCare AI is a student-first, full-stack intelligent campus support and smart routing web application. Students describe what is troubling them in natural language (English, Hindi, Odia, or mixed-language)—without needing to know university department structures—and CampusCare AI provides explainable triage, safe human-in-the-loop routing, confidential/anonymous reporting, appointments, and privacy-preserving analytics.

---

## Key Capabilities

- **Conversational Support Intake (`/get-help`)**: Natural-language submission, optional voice-to-text, automatic local draft saving, multilingual selection (English, Hindi, Odia), attachments, and **Identified / Confidential / Anonymous** reporting with HMAC-signed anonymous tracking tokens (`/track`).
- **Explainable AI Triage (`src/lib/ai/`)**: Server-side **Google Gemini API** provider (`gemini-2.5-flash`) with Zod-validated structured JSON output, prompt-injection sanitization, uncertainty/clarification detection, and a comprehensive **deterministic fallback classifier**—never diagnosing mental illness or predicting risk from grades/demographics.
- **Smart Routing & Safety Engine (`src/lib/routing/`)**: Routes across 12 campus departments and 22 staff specialists based on category, subcategory, configurable database rules, strict sensitivity clearance, staff availability, active workload balancing, and language match. Sensitive **Mental Wellbeing** and **Harassment & Safety** cases route exclusively to authorized counselors or safeguarding officers.
- **Role-Based Portals**:
  - **Student (`/student`, `/requests`, `/assistant`, `/appointments`, `/resources`, `/preferences`)**
  - **Faculty / Academic Mentor (`/faculty`)**
  - **Counselor (`/counselor`)** — isolated confidential wellbeing desk with restricted clinical notes
  - **Department Staff (`/department`)** — safeguarding, financial aid, career, hostel, IT, health/accessibility
  - **Administrator (`/admin`)** — privacy-preserving analytics (Recharts), routing rule toggles, staff availability, SLA escalation checks, announcements, and audit logs

---

## Tech Stack

- **Frontend**: Next.js (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React, Recharts
- **Backend**: Next.js Route Handlers, Zod validation, signed HTTP-only session cookies
- **Database & Auth**: Supabase PostgreSQL (20 normalized tables + Row Level Security + private Storage bucket policies) with an automatic persistent local demo store (`.campuscare-data/db.json`) when Supabase credentials are not set
- **AI**: Google Gemini API (`@google/genai`) + deterministic rule-based fallback
- **Testing**: Vitest, React Testing Library, Playwright

---

## Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Optional | Base app URL (defaults to `http://localhost:3000`) |
| `NEXT_PUBLIC_DEMO_MODE` | Optional | Enables hackathon demo banner & 1-click role switcher (`true` by default when Supabase is unconfigured) |
| `NEXT_PUBLIC_SUPABASE_URL` | Prod | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Prod | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Prod | Server-only Supabase service role key |
| `GEMINI_API_KEY` | Optional | Server-side Google Gemini API key (falls back to deterministic triage if unset) |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash` |
| `CAMPUSCARE_SESSION_SECRET` | Prod | 32+ char secret for HMAC-signed sessions & anonymous tokens |

---

## Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo Accounts (Fictional Hackathon Dataset)

All demo accounts share password: `CampusCare@2026` (or use the 1-click role selector on `/login` when Demo Mode is active).

- **Student (Rahul Sharma)**: `rahul.sharma@campus.edu.example`
- **Academic Mentor (Dr. Ananya Rao)**: `ananya.rao@campus.edu.example`
- **Counselor (Dr. Meera Nair)**: `meera.nair@campus.edu.example`
- **Safeguarding Officer (Kavita Verma)**: `kavita.verma@campus.edu.example`
- **Financial Aid Officer (Suresh Patel)**: `suresh.patel@campus.edu.example`
- **Administrator (Vikram Singh)**: `admin.vikram@campus.edu.example`

---

## Running Tests & Build

```bash
npm run typecheck   # TypeScript verification
npm test            # 62 Vitest unit, 46-scenario AI/routing, security & integration tests
npm run lint        # ESLint checks
npm run build       # Production Next.js build
npm run test:e2e    # Playwright end-to-end flows
```

---

## Supabase & Vercel Deployment

1. Create a Supabase project and run `supabase/migrations/001_initial_schema.sql`, `supabase/migrations/002_rls_policies.sql`, and `supabase/seed.sql` in the SQL editor.
2. Push this repository to GitHub and import into **Vercel**.
3. Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `CAMPUSCARE_SESSION_SECRET`, and set `NEXT_PUBLIC_DEMO_MODE=false` for production.
4. Deploy!

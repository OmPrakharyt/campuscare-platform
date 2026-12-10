# CampusCare AI — Hackathon Judge Demo Guide

## Live 3-Minute Walkthrough (Rahul Sharma Scenario)

1. Open `/login` and click **Student (Rahul Sharma)** in the **DEMO ENVIRONMENT** panel (or sign in with `rahul.sharma@campus.edu.example` / `CampusCare@2026`).
2. On the Student Dashboard (`/student`), notice the calm greeting (`"Hello, Rahul!"`), reassuring language, active requests, and prominent **Get Help** CTA.
3. Click **Get Help** (`/get-help`) and enter:
   > *"I am struggling to understand mathematics, my attendance is decreasing and I am worried about my examinations."*
4. Click **Continue** — CampusCare AI analyzes the text, recommends **Academic Support** (`Academic Mentoring Cell`), explains why, and lets Rahul confirm, edit, or request human triage.
5. Click **Confirm & Send Request** — a unique `CC-2026-XXXX` ticket is created, routed to an available Academic Mentor, and Rahul receives a confirmation screen + notification.
6. Switch roles via the top **DEMO ENVIRONMENT** pill to **Academic Mentor (Dr. Ananya Rao)** (`/faculty`) — view Rahul's new case, click **Accept**, open the case, add a private internal note, and reply to Rahul.
7. Switch to **Counselor (Dr. Meera Nair)** (`/counselor`) — demonstrate strict isolation of confidential wellbeing referrals and restricted clinical notes.
8. Switch to **Safeguarding Officer (Kavita Verma)** (`/department`) — show protected Harassment & Safety / anti-ragging escalation (`CC-2026-1005`).
9. Switch to **Administrator (Vikram Singh)** (`/admin`) — review aggregated privacy-preserving Recharts analytics, routing rules, staff workload, and audit logs.

## Additional Scenarios to Try

- **Anonymous Reporting**: Log out or open `/get-help?mode=anonymous`, submit a ragging concern, copy the `ANON-...` tracking token, and verify status tracking at `/track`.
- **Multilingual Input**: Submit a concern in Hindi (`मुझे छात्रवृत्ति और फीस जमा करने में समस्या आ रही है`) or Odia (`ମୋତେ ମାନସିକ ଚାପ ଲାଗୁଛି`) and inspect language detection & routing.
- **Ambiguous Input**: Enter `"I don't know whom to contact."` and observe uncertainty detection, clarification question, and safe routing to the **General Support Triage Desk**.

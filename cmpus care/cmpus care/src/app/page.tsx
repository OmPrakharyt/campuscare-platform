import Link from "next/link";
import {
  Accessibility,
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck,
  CheckCircle2,
  FileText,
  HeartHandshake,
  HelpCircle,
  Laptop,
  Lock,
  MessageSquareHeart,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const CATEGORY_PREVIEW = [
  { name: "Academic Support", desc: "Subject difficulty, study skills & mentoring", icon: BookOpen },
  { name: "Mental Wellbeing", desc: "Confidential counseling & stress support", icon: HeartHandshake },
  { name: "Financial Assistance", desc: "Scholarships, fee plans & emergency aid", icon: Wallet },
  { name: "Career & Placement", desc: "Internships, resumes & placement prep", icon: Briefcase },
  { name: "Attendance & Exams", desc: "Condonation, hall tickets & exam forms", icon: CalendarCheck },
  { name: "Harassment & Safety", desc: "Anti-ragging & protected safeguarding", icon: ShieldAlert },
  { name: "Hostel & Living", desc: "Maintenance, transfers & mediation", icon: Building2 },
  { name: "Health & Accessibility", desc: "Campus clinic & disability accommodations", icon: Stethoscope },
  { name: "Administrative Help", desc: "Bonafide certificates & student records", icon: FileText },
  { name: "Technical Support", desc: "Portal login, LMS & campus Wi-Fi", icon: Laptop },
  { name: "Social & Transition", desc: "Peer mentors & adjusting to campus", icon: Users },
  { name: "Not Sure? Ask Anyway", desc: "General triage routes you safely", icon: HelpCircle },
];

const FAQS = [
  {
    q: "Do I need to know which department handles my problem?",
    a: "No. Just describe what's troubling you in plain English, Hindi, or Odia. CampusCare AI understands your concern and connects you with the right authorized campus team.",
  },
  {
    q: "Who can see sensitive wellbeing or harassment requests?",
    a: "Mental Wellbeing concerns are strictly restricted to licensed campus counselors, and Harassment & Safety reports go only to certified Safeguarding Officers. General faculty and other students cannot access them.",
  },
  {
    q: "Can I report a concern anonymously?",
    a: "Yes. You can choose Identified, Confidential, or Anonymous mode. Anonymous submissions issue a private tracking token so you can check updates without sharing your identity.",
  },
  {
    q: "Does the AI make clinical or disciplinary decisions?",
    a: "Never. CampusCare AI only assists with supportive routing and clarity. Human staff always review sensitive or uncertain requests and never use automated diagnoses.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#172033]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-display font-bold text-[#172554]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#16A34A] text-white shadow-sm">
              <HeartHandshake className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg tracking-tight">CampusCare AI</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-[#172554]">
              How It Works
            </a>
            <a href="#categories" className="hover:text-[#172554]">
              Support Areas
            </a>
            <a href="#confidentiality" className="hover:text-[#172554]">
              Confidentiality
            </a>
            <a href="#faqs" className="hover:text-[#172554]">
              FAQs
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link href="/login">
              <Button variant="outline" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/get-help">
              <Button size="sm">Get Support</Button>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Hero */}
        <section className="border-b border-slate-200/70 bg-white">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800">
                <Sparkles className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                <span>Your Campus. Your Support. One Connected Platform.</span>
              </div>

              <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#172554] sm:text-5xl leading-[1.12]">
                Your Wellbeing Matters. We&apos;re Here to Help.
              </h1>

              <p className="max-w-2xl text-base sm:text-lg leading-relaxed text-[#64748B]">
                An intelligent campus support platform that understands your concerns and connects you
                with the right people, at the right time.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/get-help">
                  <Button size="lg">
                    Get Support
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
                <a href="#how-it-works">
                  <Button variant="outline" size="lg">
                    Explore How It Works
                  </Button>
                </a>
                <Link href="/login" className="text-sm font-semibold text-[#172554] hover:underline px-2">
                  Open Demo Accounts →
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-600">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> No department guesswork
                </span>
                <span className="flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-[#16A34A]" /> Confidential &amp; anonymous options
                </span>
                <span className="flex items-center gap-1.5">
                  <Accessibility className="h-4 w-4 text-[#16A34A]" /> English, Hindi &amp; Odia
                </span>
              </div>
            </div>

            {/* Calm Interactive Preview Card */}
            <div className="lg:col-span-5">
              <Card className="border-slate-200 shadow-lg">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
                      Smart Triage Preview
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      Human-reviewed
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700 border border-slate-100">
                    “I&apos;m struggling to understand mathematics, my attendance is dropping, and I&apos;m
                    worried about upcoming exams.”
                  </div>
                  <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#172554]">Recommended Team</span>
                      <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-[#16A34A] border border-emerald-200">
                        Academic Mentoring Cell
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Matched with an available Academic Mentor who can help with math concepts and
                      coordinate with your Examination Office.
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                    <span>Avg. first response: under 2 hrs</span>
                    <Link href="/track" className="font-semibold text-[#16A34A] hover:underline">
                      Track anonymous token →
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#172554]">
              Three calm steps to the right person
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#64748B]">
              Students shouldn&apos;t have to navigate college bureaucracy alone just to ask for help.
            </p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Share in your own words",
                desc: "Type or speak naturally in English, Hindi, or Odia. Choose Identified, Confidential, or Anonymous reporting.",
              },
              {
                step: "02",
                title: "Clear AI guidance + your say",
                desc: "CampusCare AI suggests the right category and urgency with a plain-English explanation. Confirm, edit, or ask for human triage.",
              },
              {
                step: "03",
                title: "Track & meet with ease",
                desc: "Only authorized staff receive your request. Chat securely, book an appointment, and follow every milestone transparently.",
              },
            ].map((item) => (
              <Card key={item.step}>
                <CardContent className="p-6">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 font-display text-xs font-bold text-[#16A34A]">
                    {item.step}
                  </span>
                  <h3 className="mt-4 font-display text-lg font-semibold text-[#172554]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{item.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Support Categories */}
        <section id="categories" className="border-y border-slate-200/70 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#172554]">
                  Every kind of campus support in one place
                </h2>
                <p className="mt-2 text-sm text-[#64748B]">
                  From coursework and scholarships to confidential wellbeing and safeguarding.
                </p>
              </div>
              <Link href="/get-help">
                <Button variant="outline" size="sm">
                  Start a Request
                </Button>
              </Link>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CATEGORY_PREVIEW.map((cat) => {
                const Icon = cat.icon;
                return (
                  <div
                    key={cat.name}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 transition-colors hover:border-[#16A34A]/50 hover:bg-white"
                  >
                    <Icon className="h-5 w-5 text-[#16A34A]" aria-hidden="true" />
                    <h3 className="mt-3 font-display text-sm font-semibold text-[#172554]">
                      {cat.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#64748B]">{cat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* AI Assistance, Confidentiality & Accessibility */}
        <section id="confidentiality" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardContent className="p-6 space-y-3">
                <MessageSquareHeart className="h-6 w-6 text-[#16A34A]" />
                <h3 className="font-display text-lg font-semibold text-[#172554]">
                  Supportive, Responsible AI
                </h3>
                <p className="text-sm leading-relaxed text-[#64748B]">
                  CampusCare Assistant helps clarify needs and recommend resources—never pretending to
                  be a therapist and never making automated clinical diagnoses.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 space-y-3">
                <ShieldCheck className="h-6 w-6 text-[#16A34A]" />
                <h3 className="font-display text-lg font-semibold text-[#172554]">
                  Strict Privacy &amp; Role Boundaries
                </h3>
                <p className="text-sm leading-relaxed text-[#64748B]">
                  Sensitive counseling and safeguarding cases are routed exclusively to cleared
                  professionals. Internal clinical notes remain invisible to students and unauthorized staff.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 space-y-3">
                <Accessibility className="h-6 w-6 text-[#16A34A]" />
                <h3 className="font-display text-lg font-semibold text-[#172554]">
                  Built for Accessibility &amp; Comfort
                </h3>
                <p className="text-sm leading-relaxed text-[#64748B]">
                  Designed around WCAG 2.2 AA contrast, keyboard navigation, voice-to-text input,
                  reduced-motion support, and multilingual understanding.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* FAQs */}
        <section id="faqs" className="border-t border-slate-200/70 bg-white">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#172554] text-center">
              Frequently Asked Questions
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {FAQS.map((item) => (
                <div key={item.q} className="rounded-2xl border border-slate-200 p-5 bg-[#F8FAFC]">
                  <h3 className="font-display text-sm font-semibold text-[#172554]">{item.q}</h3>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#64748B]">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-[#172554] text-slate-300">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 text-xs">
          <div>
            <p className="font-display text-sm font-semibold text-white">CampusCare AI</p>
            <p className="mt-1 text-slate-400">
              Your Campus. Your Support. One Connected Platform. · Challenge Track 01: Student Triage &amp; Routing
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link href="/login" className="hover:text-white">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-white">
              Student Registration
            </Link>
            <Link href="/track" className="hover:text-white">
              Track Anonymous Token
            </Link>
            <Link href="/resources" className="hover:text-white">
              Campus Helplines
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

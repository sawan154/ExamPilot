"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
    getAgentSessionUrl,
} from "@/lib/agent-integration/analysis-session";
import { DynamicOverview } from "./dynamic-overview";
import { MaterialWorkspace } from "../materials/material-workspace";
import { PlanningWorkspace } from "../planning/planning-workspace";
import {
    PracticeWorkspace,
} from "../practice/practice-workspace";

import {
    ProgressWorkspace,
} from "../progress/progress-workspace";

import {
    GraduationCap,
    LayoutDashboard,
    FolderOpen,
    CalendarDays,
    Bot,
    Brain,
    BarChart3,
    Clock,
    Target,
    ShieldCheck,
    Timer,
    ArrowRight,
    AlertTriangle,
    BookOpen,
    Menu,
    X,
    ChevronRight,
    CheckCircle2,
    FileText,
    Zap,
} from "lucide-react";

const navigation = [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Materials", icon: FolderOpen },
    { name: "Study Plan", icon: CalendarDays },
    { name: "AI Tutor", icon: Bot },
    { name: "Practice", icon: Brain },
    { name: "Progress", icon: BarChart3 },
] as const;

type Section = (typeof navigation)[number]["name"];

const panel =
    "rounded-2xl border border-slate-800 " +
    "bg-[#111b2e] p-5";

export function ExamDashboard() {
    const router = useRouter();
    const [section, setSection] =
        useState<Section>("Overview");

    const [mobileMenu, setMobileMenu] =
        useState(false);

    function navigate(next: Section) {
        setSection(next);
        setMobileMenu(false);
    }

    return (
        <div className="min-h-screen bg-[#090f1c] text-slate-100">

            {/* Mobile header */}

            <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800 bg-[#0d1525] p-4 lg:hidden">
                <div className="flex items-center gap-3">
                    <GraduationCap className="text-indigo-400" />
                    <span className="text-xl font-bold">
                        ExamPilot
                    </span>
                </div>

                <button
                    type="button"
                    aria-label="Toggle navigation"
                    aria-expanded={mobileMenu}
                    onClick={() => setMobileMenu(!mobileMenu)}
                >
                    {mobileMenu ? <X /> : <Menu />}
                </button>
            </header>

            {/* Sidebar */}

            <aside
                className={`fixed bottom-0 left-0 top-0 z-40 w-64 flex-col border-r border-slate-800 bg-[#0d1525] p-5 lg:flex ${mobileMenu ? "flex" : "hidden"
                    }`}
            >
                <div className="mb-12 flex items-center gap-3">
                    <div className="rounded-xl bg-indigo-600 p-3">
                        <GraduationCap size={26} />
                    </div>

                    <div>
                        <h1 className="text-xl font-bold">
                            ExamPilot
                        </h1>
                        <p className="text-xs text-slate-400">
                            Academic intelligence
                        </p>
                    </div>
                </div>

                <p className="mb-4 text-xs font-semibold tracking-widest text-slate-500">
                    WORKSPACE
                </p>

                <nav className="space-y-2">
                    {navigation.map((item) => {
                        const Icon = item.icon;
                        const active = section === item.name;

                        return (
                            <button
                                key={item.name}
                                type="button"
                                aria-current={
                                    active ? "page" : undefined
                                }
                                onClick={() => navigate(item.name)}
                                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition-colors ${active
                                        ? "bg-indigo-500/15 font-medium text-indigo-300"
                                        : "text-slate-400 hover:bg-slate-800 hover:text-white"
                                    }`}
                            >
                                <Icon size={19} />
                                {item.name}

                                {active && (
                                    <ChevronRight
                                        size={15}
                                        className="ml-auto"
                                    />
                                )}
                            </button>
                        );
                    })}
                </nav>

                <div className="mt-auto rounded-xl border border-indigo-500/20 bg-indigo-500/10 p-4">
                    <div className="mb-2 flex items-center gap-2 text-indigo-300">
                        <Zap size={16} />
                        <span className="text-sm font-semibold">
                            Student workspace
                        </span>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-400">
                        Profile calculations use saved student data.
                        Live AI tutoring requires an available model.
                    </p>
                </div>
            </aside>

            {mobileMenu && (
                <button
                    type="button"
                    aria-label="Close navigation"
                    className="fixed inset-0 z-30 bg-black/60 lg:hidden"
                    onClick={() => setMobileMenu(false)}
                />
            )}

            {/* Main workspace */}

            <main className="lg:ml-64">
                <div className="mx-auto max-w-[1500px] p-5 md:p-8">

                    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <p className="mb-2 text-xs font-semibold tracking-widest text-indigo-400">
                                STUDENT WORKSPACE
                            </p>

                            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
                                {section}
                            </h2>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
  <a href="/account" className="rounded-xl border border-slate-600 px-4 py-3 text-sm font-semibold hover:bg-slate-800">Account</a>
<button
    type="button"
    onClick={() => router.push(getAgentSessionUrl())}
    className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold hover:bg-indigo-500"
>
    <Bot size={18} />
    Open AI Tutor
    <ArrowRight size={16} />
</button>
</div>
                    </div>

                    {section === "Overview" ? (
                        <DynamicOverview navigate={navigate} />
                    ) : section === "Materials" ? (
                        <MaterialWorkspace />
                    ) : section === "Study Plan" ? (
                        <PlanningWorkspace />
                    ) : section === "Practice" ? (
                        <PracticeWorkspace />
                    ) : section === "Progress" ? (
                        <ProgressWorkspace />
                    ) : (
                        <SectionContent section={section} />
                    )}

                    <footer className="mt-10 border-t border-slate-800 py-5 text-xs text-slate-500">
                        ExamPilot Â· Evidence-grounded preparation
                        Â· Powered by Eve
                    </footer>
                </div>
            </main>
        </div>
    );
}

function SectionContent({
    section,
}: {
    section: Exclude<Section, "Overview">;
}) {
    const router = useRouter();
    const content = {
        Materials: {
            icon: FileText,
            title: "Material intelligence",
            description:
                "Upload official syllabi, past papers, lecture notes and handwritten images for evidence-grounded analysis.",
            features: [
                "PDF extraction and page-level references",
                "Image quality and readability assessment",
                "Missing material identification",
                "Syllabus and historical evidence conflicts",
            ],
        },

        "Study Plan": {
            icon: CalendarDays,
            title: "Adaptive study planning",
            description:
                "Build a realistic preparation schedule using available time, academic priorities and existing commitments.",
            features: [
                "Available study-time calculation",
                "Chapter priority ranking",
                "Protected sleep and scheduled breaks",
                "Progress-aware adaptive replanning",
            ],
        },

        "AI Tutor": {
            icon: Bot,
            title: "Your academic AI agent",
            description:
                "Work with ExamPilot through Eve's native conversational interface.",
            features: [
                "Evidence-grounded academic assistance",
                "Deterministic planning tools",
                "Specialist material auditing",
                "Persistent session context",
            ],
        },

        Practice: {
            icon: Brain,
            title: "Active recall and assessment",
            description:
                "Evaluate understanding through independent questions rather than relying on familiarity with notes.",
            features: [
                "Concept-based questioning",
                "Assistance-aware assessment",
                "Weak concept identification",
                "Mastery-based study recommendations",
            ],
        },

        Progress: {
            icon: BarChart3,
            title: "Learning progress",
            description:
                "Track actual completed study time and assessment-based mastery.",
            features: [
                "Completed study and practice sessions",
                "Persistent assessment records",
                "Learning and revision separation",
                "Updated mastery and remediation",
            ],
        },
    };

    const selected = content[section];
    const Icon = selected.icon;

    return (
        <section className={panel}>
            <div className="mb-5 inline-flex rounded-xl bg-indigo-500/15 p-4 text-indigo-300">
                <Icon size={28} />
            </div>

            <h3 className="text-2xl font-semibold">
                {selected.title}
            </h3>

            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">
                {selected.description}
            </p>

            <div className="mt-6 grid gap-3 md:grid-cols-2">
                {selected.features.map((feature) => (
                    <div
                        key={feature}
                        className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0d1525] p-4"
                    >
                        <CheckCircle2
                            size={18}
                            className="shrink-0 text-indigo-400"
                        />

                        <span className="text-sm text-slate-300">
                            {feature}
                        </span>
                    </div>
                ))}
            </div>

            <p className="mt-6 text-sm text-amber-300">
                {section === "AI Tutor"
                    ? "Live mode requires an available model provider."
                    : "Dedicated controls are under development. Backend capabilities can currently be accessed through the AI tutor."}
            </p>

            <button
    type="button"
    onClick={() => router.push(getAgentSessionUrl())}
    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold hover:bg-indigo-500"
>
    Continue to AI Tutor
    <ArrowRight size={16} />
</button>
        </section>
    );
}

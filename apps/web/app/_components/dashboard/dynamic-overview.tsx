"use client";

import { readExamResult } from "@/lib/exam-pilot/profile-workspace";
import { currentWorkspace } from "@/lib/exam-pilot/profile-workspace";
import { useEffect, useState } from "react";
import Link from "next/link";

import {
  Clock,
  Target,
  ShieldCheck,
  Timer,
  ArrowRight,
  AlertTriangle,
  BookOpen,
  CalendarDays,
  Moon,
  FolderOpen,
  GraduationCap,
  CheckCircle2,
} from "lucide-react";

import {
  
  type ProfileResult,
} from "@/lib/exam-pilot/profile-result";

import {
  studentProfileSchema,
} from "@/lib/exam-pilot/student-profile";

const panel =
  "rounded-2xl border border-slate-800 " +
  "bg-[#111b2e] p-5";

function formatDuration(minutes: number) {
  const safe = Math.max(0, Math.floor(minutes));

  return `${Math.floor(safe / 60)}h ${safe % 60}m`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(
    undefined,
    {
      dateStyle: "medium",
      timeStyle: "short",
    },
  );
}

export function DynamicOverview({
  navigate,
}: {
  navigate: (
    section: "Materials" | "Study Plan"
  ) => void;
}) {
  const [result, setResult] =
    useState<ProfileResult | null>(null);

  const [ready, setReady] = useState(false);

  const [storageError, setStorageError] =
    useState("");

  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    try {
      const raw = readExamResult();

      if (raw) {
        const parsed = JSON.parse(raw);

        if (
          parsed.ok !== true ||
          !studentProfileSchema.safeParse(
            parsed.profile,
          ).success ||
          !parsed.marks ||
          !parsed.time ||
          !Array.isArray(parsed.warnings) ||
          !parsed.metadata
        ) {
          throw new Error(
            "Invalid saved calculation.",
          );
        }

        setResult(parsed as ProfileResult);
      }
    } catch {
      setStorageError(
        "Saved profile could not be loaded. " +
        "Configure your examination again.",
      );
    } finally {
      setReady(true);
    }

    const interval = window.setInterval(
      () => setNow(Date.now()),
      1000,
    );

    return () => window.clearInterval(interval);
  }, []);

  if (!ready) {
    return (
      <section className={panel}>
        <p className="text-sm text-slate-400">
          Loading student workspace...
        </p>
      </section>
    );
  }

  if (!result) {
    return (
      <div className="space-y-6">
        <section className="rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-[#202c54] to-[#111b2e] p-8">

          <div className="flex items-center gap-2 text-sm font-medium text-indigo-200">
            <GraduationCap size={23} aria-hidden="true" />
            Welcome to ExamPilot
          </div>
          <h3 className="mt-5 max-w-2xl text-3xl font-bold tracking-tight md:text-4xl">
            How much time do you have to study?
          </h3>
          <p className="mt-3 max-w-xl leading-relaxed text-slate-300">
            Enter your exam date, marks and commitments to see how many
            marks you need and how much study time you have left.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/onboarding?mode=new"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold hover:bg-indigo-500">
              Get started <ArrowRight size={17} aria-hidden="true" />
            </Link>
            {!currentWorkspace().owner && <Link href="/onboarding?mode=demo"
              className="rounded-xl border border-indigo-300/40 px-5 py-3 text-sm font-semibold hover:bg-indigo-400/10">
              Try demo
            </Link>}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            {currentWorkspace().owner ? "Save your exam details to access them on another device." :
              "The demo uses a fictional Control Systems exam. Guest profiles stay in this browser."}
          </p>

          {storageError && (
            <p className="mt-4 text-sm text-amber-300">
              {storageError}
            </p>
          )}
        </section>

        <section className={panel}>
          <h3 className="text-lg font-semibold">
            Your preparation workflow
          </h3>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {[
              {
                title: "Configure examination",
                description:
                  "Calculate marks and available time.",
              },
              {
                title: "Analyze materials",
                description:
                  "Verify syllabus, notes and past papers.",
              },
              {
                title: "Build your study plan",
                description:
                  "Prioritize learning and adapt to progress.",
              },
            ].map((step, index) => (
              <article
                key={step.title}
                className="rounded-xl bg-[#0d1525] p-5"
              >
                <span className="text-sm font-bold text-indigo-400">
                  STEP {index + 1}
                </span>

                <h4 className="mt-3 font-semibold">
                  {step.title}
                </h4>

                <p className="mt-2 text-xs text-slate-400">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const { profile, marks, time } = result;

  const isDemo =
    profile.studentName === "Sneha Kulkarni" &&
    profile.subject === "Control Systems" &&
    Date.parse(profile.currentTime) ===
      Date.parse("2026-12-14T21:40:00+05:30") &&
    Date.parse(profile.examTime) ===
      Date.parse("2026-12-17T10:00:00+05:30");

  const referenceTime = isDemo
    ? Date.parse(profile.currentTime)
    : now;

  const remainingMs = Math.max(
    0,
    Date.parse(profile.examTime) - referenceTime,
  );

  const remainingMinutes = remainingMs / 60_000;

  const examStarted =
    remainingMs === 0;

  const metrics = [
    {
      label: "Available study budget",
      value: time.availableStudyDuration,
      detail: "Saved calculation snapshot",
      icon: Clock,
      color: "text-indigo-400",
    },
    {
      label: "Passing requirement",
      value:
        `${marks.requiredToPass} / ` +
        profile.externalMaximum,
      detail: marks.passingPossible
        ? "Mathematically achievable"
        : "Not achievable under supplied rules",
      icon: ShieldCheck,
      color: "text-emerald-400",
    },
    {
      label: "Target requirement",
      value:
        `${marks.requiredForTarget} / ` +
        profile.externalMaximum,
      detail:
        `For ${profile.targetTotal} marks overall`,
      icon: Target,
      color: "text-amber-400",
    },
    {
      label: "Time until examination",
      value: examStarted
        ? "Exam time reached"
        : formatDuration(remainingMinutes),
      detail: isDemo
        ? "Fixed demonstration clock"
        : "Live examination countdown",
      icon: Timer,
      color: "text-sky-400",
    },
  ];

  const allocation = [
    {
      label: "Available study time",
      minutes: time.availableStudyMinutes,
      color: "#6366f1",
    },
    {
      label: "Protected sleep",
      minutes: time.protectedSleepMinutes,
      color: "#14b8a6",
    },
    {
      label: "Other blocked time",
      minutes: Math.max(
        0,
        time.blockedMinutes -
          time.protectedSleepMinutes,
      ),
      color: "#f59e0b",
    },
    {
      label: "Reserved buffer",
      minutes: time.reservedBufferMinutes,
      color: "#64748b",
    },
  ];

  return (
    <div className="space-y-6">

      <section className="rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-[#202c54] via-[#17233e] to-[#111b2e] p-6 md:p-8">

        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-indigo-400/10 px-3 py-1 text-xs text-indigo-300">
          <BookOpen size={14} />

          {isDemo
            ? "Fictional demonstration scenario"
            : "Personalized preparation workspace"}
        </div>

        <h3 className="text-3xl font-bold">
          {isDemo ? "Control Systems demo" : "Welcome, " + profile.studentName + "."}
        </h3>

        <p className="mt-3 text-lg text-indigo-200">
          {isDemo ? "Sample student: " + profile.studentName : profile.subject}
        </p>

        <p className="mt-2 text-sm text-slate-300">
          Examination: {formatDate(profile.examTime)}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">

          <Link
            href={isDemo ? "/onboarding?mode=new" : "/onboarding"}
            className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold hover:bg-emerald-500"
          >
            {isDemo ? "Create my own profile" : "Edit examination profile"}
          </Link>

          <button
            type="button"
            onClick={() => navigate("Study Plan")}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold"
          >
            Open study planning
            <ArrowRight size={16} />
          </button>

          <button
            type="button"
            onClick={() => navigate("Materials")}
            className="rounded-xl border border-slate-600 px-5 py-3 text-sm"
          >
            Analyze materials
          </button>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <article
              key={metric.label}
              className={panel}
            >
              <Icon
                size={23}
                className={metric.color}
              />

              <p className="mt-4 text-sm text-slate-400">
                {metric.label}
              </p>

              <p className="mt-2 text-2xl font-bold">
                {metric.value}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                {metric.detail}
              </p>
            </article>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">

        <section className={panel}>
          <h3 className="text-lg font-semibold">
            Preparation time allocation
          </h3>

          <p className="mt-2 text-sm text-slate-400">
            Total period: {time.totalDuration}
          </p>

          <div className="mt-6 flex h-5 overflow-hidden rounded-full bg-slate-800">
            {allocation.map((item) => (
              <div
                key={item.label}
                title={
                  `${item.label}: ` +
                  formatDuration(item.minutes)
                }
                style={{
                  width:
                    `${time.totalMinutes > 0
                      ? item.minutes /
                        time.totalMinutes * 100
                      : 0}%`,
                  backgroundColor: item.color,
                }}
              />
            ))}
          </div>

          <div className="mt-6 space-y-4">
            {allocation.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-3"
              >
                <span
                  className="h-3 w-3 rounded-full"
                  style={{
                    backgroundColor: item.color,
                  }}
                />

                <span className="text-sm text-slate-300">
                  {item.label}
                </span>

                <span className="ml-auto text-sm font-semibold">
                  {formatDuration(item.minutes)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className={panel}>
          <div className="flex items-center gap-3">
            <AlertTriangle
              className="text-amber-400"
              size={22}
            />

            <h3 className="text-lg font-semibold">
              Preparation warnings
            </h3>
          </div>

          {result.warnings.length === 0 ? (
            <div className="mt-5 flex gap-3 rounded-xl bg-[#0d1525] p-4">
              <CheckCircle2
                className="shrink-0 text-emerald-400"
                size={20}
              />

              <p className="text-sm text-slate-300">
                No calculation warnings were generated.
                Academic material verification is still pending.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {result.warnings.map((warning) => (
                <p
                  key={warning}
                  className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-300"
                >
                  {warning}
                </p>
              ))}
            </div>
          )}

          <div className="mt-5 space-y-2">
            {marks.assumptions.map((assumption) => (
              <p
                key={assumption}
                className="text-xs text-slate-400"
              >
                {assumption}
              </p>
            ))}
          </div>
        </section>
      </div>

      <section className={panel}>
        <div className="mb-5 flex items-center gap-3">
          <CalendarDays className="text-indigo-400" />

          <h3 className="text-lg font-semibold">
            Protected commitments
          </h3>
        </div>

        {profile.commitments.length === 0 && (
          <p className="text-sm text-slate-400">
            No commitments have been supplied.
          </p>
        )}

        <div className="space-y-3">
          {profile.commitments.map(
            (commitment, index) => (
              <article
                key={index}
                className="flex flex-wrap items-center gap-4 rounded-xl bg-[#0d1525] p-4"
              >
                {commitment.category === "sleep" ? (
                  <Moon
                    size={20}
                    className="text-indigo-400"
                  />
                ) : (
                  <CalendarDays
                    size={20}
                    className="text-amber-400"
                  />
                )}

                <div>
                  <p className="text-sm font-medium">
                    {commitment.name}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {formatDate(commitment.start)}
                    {" - "}
                    {formatDate(commitment.end)}
                  </p>
                </div>

                <span className="ml-auto rounded-lg bg-slate-800 px-3 py-1 text-xs text-slate-300">
                  {commitment.category}
                </span>
              </article>
            ),
          )}
        </div>
      </section>

      <section className={panel}>
        <div className="flex items-center gap-3">
          <Clock className="text-indigo-400" />

          <h3 className="text-lg font-semibold">
            Available preparation windows
          </h3>
        </div>

        <p className="mt-2 text-xs text-slate-400">
          These windows are calculated before allocating
          the additional personal and break buffer.
          They are not yet a study timetable.
        </p>

        <div className="mt-5 space-y-3">
          {time.freeWindows.map((window, index) => (
            <article
              key={index}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0d1525] p-4"
            >
              <div>
                <p className="text-sm">
                  {formatDate(window.start)}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Until {formatDate(window.end)}
                </p>
              </div>

              <span className="text-sm font-semibold text-indigo-300">
                {formatDuration(window.durationMinutes)}
              </span>
            </article>
          ))}
        </div>
      </section>

      <section className={panel}>
        <div className="flex items-center gap-3">
          <FolderOpen className="text-indigo-400" />

          <h3 className="text-lg font-semibold">
            Chapter priorities and evidence
          </h3>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-400">
          Chapter rankings, missing materials and syllabus
          conflicts will appear after academic evidence
          has been analyzed. No fictional priority scores
          are presented as your actual results.
        </p>

        <button
          type="button"
          onClick={() => navigate("Materials")}
          className="mt-5 flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold"
        >
          Open materials workspace
          <ArrowRight size={16} />
        </button>
      </section>

      <p className="text-xs leading-relaxed text-slate-500">
        Calculation saved at{" "}
        {formatDate(result.metadata.calculatedAt)}.
        Study budget and preparation windows are saved
        snapshots. Recalculate after changes to your
        commitments or available time.
        No AI credits were used for these calculations.
      </p>
    </div>
  );
}

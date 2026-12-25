"use client";

import { readExamResult } from "@/lib/exam-pilot/profile-workspace";
import { useEffect, useState } from "react";
import Link from "next/link";

import {
  Plus,
  Pencil,
  Trash2,
  CalendarDays,
  AlertTriangle,
  Calculator,
  BookOpen,
  Database,
  Loader2,
} from "lucide-react";

import {
  
  type ProfileResult,
} from "@/lib/exam-pilot/profile-result";

import {
  studentProfileSchema,
} from "@/lib/exam-pilot/student-profile";

import {
  createEmptyChapter,
  formatMinutes,
  masteryLabel,
  type Chapter,
  type RankingResult,
} from "@/lib/planning/planning-types";

import {
  getPlanningProfileKey,
  loadChapters,
  saveChapters,
} from "@/lib/planning/planning-storage";

import {
  getDemoChapters,
} from "@/lib/planning/demo-chapters";

import {
  calculatePriorities,
} from "@/lib/planning/planning-client";

import { ChapterEditor } from "./chapter-editor";
import { TimetableControls } from "./timetable-controls";
import {
  createPlanningSnapshot,
  saveRankingResult,
  restoreRankingResult,
  invalidateSavedPlanning,
} from "@/lib/planning/plan-storage";

const panel =
  "rounded-2xl border border-slate-800 bg-[#111b2e] p-5";

const primaryButton =
  "inline-flex items-center justify-center gap-2 " +
  "rounded-xl bg-indigo-600 px-4 py-3 text-sm " +
  "font-semibold hover:bg-indigo-500 " +
  "disabled:cursor-not-allowed disabled:opacity-40";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 " +
  "rounded-xl border border-slate-700 px-4 py-3 " +
  "text-sm hover:bg-slate-800 " +
  "disabled:cursor-not-allowed disabled:opacity-40";

const bandColors: Record<string, string> = {
  critical: "text-red-300",
  high: "text-orange-300",
  medium: "text-indigo-300",
  low: "text-slate-400",
  verify_first: "text-amber-300",
  excluded: "text-slate-500",
};

export function PlanningWorkspace() {
  const [profile, setProfile] =
    useState<ProfileResult | null>(null);

  const [profileKey, setProfileKey] = useState("");

  const [chapters, setChapters] =
    useState<Chapter[]>([]);

  const [editing, setEditing] =
    useState<Chapter | null>(null);

  const [ranking, setRanking] =
    useState<RankingResult | null>(null);

  const [ready, setReady] = useState(false);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [storageFailed, setStorageFailed] =
    useState(false);

  useEffect(() => {
    try {
      const raw = readExamResult();

      if (!raw) return;

      const result = JSON.parse(raw);

      if (
        result.ok !== true ||
        !studentProfileSchema.safeParse(
          result.profile
        ).success ||
        !result.time ||
        !Number.isFinite(
          result.time.availableStudyMinutes
        ) ||
        result.time.availableStudyMinutes < 0
      ) {
        throw new Error(
          "Invalid saved examination profile."
        );
      }

      const key = getPlanningProfileKey(result);

      const savedChapters = loadChapters(key);

setProfile(result);
setProfileKey(key);
setChapters(savedChapters);

try {
  const snapshot = createPlanningSnapshot(
    result,
    savedChapters
  );

  const savedRanking = restoreRankingResult(
    key,
    snapshot
  );

  setRanking(savedRanking);

} catch (failure) {
  setError(
    failure instanceof Error
      ? `Saved ranking could not be restored: ${failure.message}`
      : "Saved ranking could not be restored."
  );
}

    } catch (failure) {
      setStorageFailed(true);

      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to load saved planning data."
      );
    } finally {
      setReady(true);
    }
  }, []);

  function commit(next: Chapter[]) {
  if (!profileKey || storageFailed) {
    throw new Error("Planning storage is unavailable.");
  }

  saveChapters(profileKey, next);

  setChapters(next);
  setRanking(null);
  setError("");

  try {
    invalidateSavedPlanning(profileKey);

  } catch (failure) {
    setError(
      failure instanceof Error
        ? `Chapters saved, but plan invalidation failed: ${failure.message}`
        : "Chapters saved, but plan invalidation failed."
    );
  }
}

  function saveChapter(chapter: Chapter) {
    const exists = chapters.some(
      item => item.chapterId === chapter.chapterId
    );

    const next = exists
      ? chapters.map(item =>
          item.chapterId === chapter.chapterId
            ? chapter
            : item
        )
      : [...chapters, chapter];

    commit(next);
    setEditing(null);
  }

  function removeChapter(chapter: Chapter) {
    if (!window.confirm(
      `Remove "${chapter.title}" from your study plan?`
    )) return;

    try {
      commit(
        chapters.filter(
          item => item.chapterId !== chapter.chapterId
        )
      );
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to remove chapter."
      );
    }
  }

  function loadDemo() {
    if (
      chapters.length > 0 &&
      !window.confirm(
        "Replace existing chapters with the fictional demo dataset?"
      )
    ) return;

    try {
      commit(getDemoChapters());
      setEditing(null);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to load demo chapters."
      );
    }
  }

  async function rank() {
    if (!profile || chapters.length === 0 || busy) {
      return;
    }

    setBusy(true);
    setError("");
    setRanking(null);

    try {
      const result = await calculatePriorities({
        chapters,
        availableStudyMinutes:
          profile.time.availableStudyMinutes,
      });

      setRanking(result.ranking);

try {
  saveRankingResult(
    profileKey,
    createPlanningSnapshot(profile, chapters),
    result.ranking
  );

} catch (failure) {
  setError(
    failure instanceof Error
      ? `Ranking calculated but not saved: ${failure.message}`
      : "Ranking calculated but not saved."
  );
}

    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to calculate priorities."
      );
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <section className={panel}>
        <p className="text-sm text-slate-400">
          Loading planning workspace...
        </p>
      </section>
    );
  }

  if (storageFailed) {
    return (
      <section className={panel}>
        <h3 className="font-semibold text-amber-300">
          Planning data could not be loaded
        </h3>

        <p className="mt-3 text-sm text-slate-400">
          {error}
        </p>

        <p className="mt-3 text-xs text-slate-500">
          Existing saved chapters have not been overwritten.
        </p>

        <Link
          href="/onboarding"
          className={`${primaryButton} mt-5`}
        >
          Review examination profile
        </Link>
      </section>
    );
  }

  if (!profile) {
    return (
      <section className={panel}>
        <CalendarDays
          size={32}
          className="mb-4 text-indigo-400"
        />

        <h3 className="text-xl font-semibold">
          Configure your examination first
        </h3>

        <p className="mt-3 text-sm text-slate-400">
          A saved examination profile is required to
          calculate a realistic study budget.
        </p>

        <Link
          href="/onboarding"
          className={`${primaryButton} mt-5`}
        >
          Configure examination
        </Link>
      </section>
    );
  }

  const isDemo =
    profile.profile.studentName === "Sneha Kulkarni" &&
    profile.profile.subject === "Control Systems" &&
    Date.parse(profile.profile.currentTime) ===
      Date.parse("2026-12-14T21:40:00+05:30") &&
    Date.parse(profile.profile.examTime) ===
      Date.parse("2026-12-17T10:00:00+05:30");

  const studyReady = chapters.filter(
    chapter =>
      chapter.syllabusStatus === "confirmed" &&
      ["complete", "partial"].includes(
        chapter.materialStatus
      )
  ).length;

  const materialGaps = chapters.filter(
    chapter =>
      ["missing", "unreadable"].includes(
        chapter.materialStatus
      )
  ).length;

  const unverified = chapters.filter(
    chapter => chapter.syllabusStatus === "unverified"
  ).length;

  const displayedChapters = ranking
    ? ranking.rankedChapters.map(
        item =>
          chapters.find(
            chapter => chapter.chapterId === item.chapterId
          )!
      )
    : chapters;

  const controlsDisabled = busy || editing !== null;

  return (
    <div className="space-y-6">

      <section className="rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-[#202c54] to-[#111b2e] p-6">

        <div className="flex items-center gap-3">
          <CalendarDays
            size={28}
            className="text-indigo-400"
          />

          <h2 className="text-2xl font-bold">
            Intelligent Study Planner
          </h2>
        </div>

        <p className="mt-3 text-sm text-slate-300">
          {profile.profile.subject} -{" "}
          {profile.profile.studentName}
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">

          <div className="rounded-xl bg-[#0d1525] p-4">
            <p className="text-xs text-slate-400">
              Available study budget
            </p>

            <p className="mt-2 text-2xl font-bold text-indigo-300">
              {formatMinutes(
                profile.time.availableStudyMinutes
              )}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Saved examination calculation
            </p>
          </div>

          <div className="rounded-xl bg-[#0d1525] p-4">
            <p className="text-xs text-slate-400">
              Calculation mode
            </p>

            <p className="mt-2 text-lg font-semibold text-emerald-300">
              Deterministic
            </p>

            <p className="mt-2 text-xs text-slate-500">
              No AI credits required
            </p>
          </div>

        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-400">
          Recalculate your examination profile if available
          time or protected commitments have changed.
        </p>

      </section>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

        {[
          {
            title: "Total chapters",
            value: chapters.length,
            color: "text-indigo-300",
          },
          {
            title: "Study ready",
            value: studyReady,
            color: "text-emerald-300",
          },
          {
            title: "Missing / unreadable",
            value: materialGaps,
            color: "text-red-300",
          },
          {
            title: "Unverified topics",
            value: unverified,
            color: "text-amber-300",
          },
        ].map(metric => (
          <article key={metric.title} className={panel}>
            <p className="text-xs text-slate-400">
              {metric.title}
            </p>

            <p className={`mt-2 text-3xl font-bold ${metric.color}`}>
              {metric.value}
            </p>
          </article>
        ))}

      </div>

      <section className={panel}>

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-3">
            <BookOpen className="text-indigo-400" />

            <h3 className="text-lg font-semibold">
              Chapter management
            </h3>
          </div>

          <button
            type="button"
            disabled={controlsDisabled || chapters.length >= 100}
            onClick={() => setEditing(createEmptyChapter())}
            className={primaryButton}
          >
            <Plus size={17} />
            Add chapter
          </button>

        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          Chapter information is manually supplied and has
          not been independently verified by the agent.
          Priority scores are planning heuristics, not
          examination probabilities.
        </p>

        {isDemo && (
          <button
            type="button"
            disabled={controlsDisabled}
            onClick={loadDemo}
            className={`${secondaryButton} mt-4`}
          >
            <Database size={16} />
            Load fictional demo chapters
          </button>
        )}

      </section>

      {editing && (
        <ChapterEditor
          key={editing.chapterId}
          chapter={editing}
          onSave={saveChapter}
          onCancel={() => setEditing(null)}
        />
      )}

      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertTriangle size={20} />
          {error}
        </div>
      )}

      {chapters.length === 0 && (
        <section className={`${panel} py-10 text-center`}>

          <BookOpen
            size={36}
            className="mx-auto mb-4 text-slate-500"
          />

          <h3 className="font-semibold">
            No chapters added yet
          </h3>

          <p className="mt-2 text-sm text-slate-400">
            Add chapters from your examination syllabus
            to begin planning.
          </p>

        </section>
      )}

      <div className="space-y-3">

        {displayedChapters.map(chapter => {
          const ranked = ranking?.rankedChapters.find(
            item => item.chapterId === chapter.chapterId
          );

          return (
            <article
              key={chapter.chapterId}
              className={panel}
            >

              <div className="flex flex-wrap items-start gap-3">

                <div className="min-w-0 flex-1">

                  <h4 className="break-words text-base font-semibold">
                    {ranked ? `${ranked.rank}. ` : ""}
                    {chapter.title}
                  </h4>

                  <p className="mt-2 text-xs text-slate-400">
                    {masteryLabel(chapter.mastery)}
                  </p>

                </div>

                {ranked && (
                  <div className="text-right">

                    <p className="text-2xl font-bold text-indigo-300">
                      {ranked.priorityScore}
                    </p>

                    <p className={`text-xs ${bandColors[ranked.priorityBand]}`}>
                      {ranked.priorityBand.replaceAll("_", " ")}
                    </p>

                  </div>
                )}

                <button
                  type="button"
                  disabled={controlsDisabled}
                  aria-label={`Edit ${chapter.title}`}
                  onClick={() => setEditing(chapter)}
                  className="rounded-lg bg-slate-800 p-2 text-slate-300 disabled:opacity-40"
                >
                  <Pencil size={17} />
                </button>

                <button
                  type="button"
                  disabled={controlsDisabled}
                  aria-label={`Delete ${chapter.title}`}
                  onClick={() => removeChapter(chapter)}
                  className="rounded-lg bg-red-500/10 p-2 text-red-300 disabled:opacity-40"
                >
                  <Trash2 size={17} />
                </button>

              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-xs">

                <span className="rounded-lg bg-slate-800 px-3 py-2">
                  Syllabus: {chapter.syllabusStatus}
                </span>

                <span className="rounded-lg bg-slate-800 px-3 py-2">
                  Materials: {chapter.materialStatus}
                </span>

                <span className="rounded-lg bg-slate-800 px-3 py-2">
                  Duration:{" "}
                  {chapter.estimatedStudyMinutes === null
                    ? "Unknown"
                    : formatMinutes(
                        chapter.estimatedStudyMinutes
                      )}
                </span>

              </div>

              {ranked && (
                <>

                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{
                        width: `${ranked.priorityScore}%`,
                      }}
                    />
                  </div>

                  <details className="mt-4">

                    <summary className="cursor-pointer text-sm text-indigo-300">
                      Priority explanation
                    </summary>

                    <div className="mt-3 space-y-2 text-xs">

                      {ranked.reasons.map((reason, index) => (
                        <p
                          key={`reason-${index}`}
                          className="text-slate-300"
                        >
                          {reason === "Confirmed in the official syllabus."
                            ? "Syllabus inclusion marked confirmed in supplied inputs."
                            : reason === "Confirmed outside the official syllabus."
                              ? "Syllabus exclusion marked in supplied inputs."
                              : reason}
                        </p>
                      ))}

                      {ranked.warnings.map((warning, index) => (
                        <p
                          key={`warning-${index}`}
                          className="text-amber-300"
                        >
                          {warning}
                        </p>
                      ))}

                      {ranked.recommendedActions.map((action, index) => (
                        <p
                          key={`action-${index}`}
                          className="text-indigo-300"
                        >
                          Recommended: {action}
                        </p>
                      ))}

                    </div>

                  </details>

                </>
              )}

            </article>
          );
        })}

      </div>

      <section className={panel}>

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>
            <h3 className="font-semibold">
              Calculate preparation priorities
            </h3>

            <p className="mt-2 text-xs text-slate-400">
              Uses the verified deterministic ranking engine.
            </p>
          </div>

          <button
            type="button"
            disabled={
              controlsDisabled || chapters.length === 0
            }
            onClick={rank}
            className={primaryButton}
          >
            {busy
              ? <Loader2 size={17} className="animate-spin" />
              : <Calculator size={17} />
            }

            {busy
              ? "Calculating..."
              : "Calculate priorities"
            }
          </button>

        </div>

        {ranking && (
          <div className="mt-5 rounded-xl bg-[#0d1525] p-4">

            <p className="text-sm font-semibold text-emerald-300">
              Priorities calculated successfully
            </p>

            <p className="mt-3 text-xs text-slate-400">
              Known confirmed-topic duration:{" "}
              {formatMinutes(
                ranking.knownEstimatedMinutes
              )}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Confirmed topics with unknown duration:{" "}
              {ranking.unknownDurationCount}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Known duration shortfall:{" "}
              {formatMinutes(
                ranking.knownTimeShortfallMinutes
              )}
            </p>

            <p className="mt-3 text-xs text-slate-500">
              {ranking.methodology.disclaimer}
            </p>

          </div>
        )}

      </section>
      {ranking && (
  <TimetableControls
    key={createPlanningSnapshot(profile, chapters)}
    profile={profile}
    profileKey={profileKey}
    inputSnapshot={
      createPlanningSnapshot(profile, chapters)
    }
    chapters={chapters}
    ranking={ranking}
    disabled={controlsDisabled}
  />
)}

      <p className="text-xs leading-relaxed text-slate-500">
        Chapters, rankings and generated timetables
are saved locally in this browser.
Changes invalidate outdated planning results.
Previous timetable versions are retained.
Manual inputs are separate from the agent's
academic evidence ledger.
      </p>

    </div>
  );
}
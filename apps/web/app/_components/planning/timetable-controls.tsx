"use client";

import { useState, useRef, useEffect } from "react";

import {
  createReplanContext,
} from "@/lib/planning/replan-persistence";

import type {
  ReplanPreview,
} from "@/lib/planning/replan-types";
import {
  savePlanVersion,
  restoreActivePlan,
  deactivateActivePlan,
} from "@/lib/planning/plan-storage";

import type {
  SavedPlanVersion,
} from "@/lib/planning/plan-types";

import { PlanHistory } from "./plan-history";

import { AdaptiveReplanning } from "./adaptive-replanning";

import type {
  Chapter,
} from "@/lib/planning/planning-types";

import {
  CalendarDays,
  Settings2,
  Loader2,
  AlertTriangle,
} from "lucide-react";

import type {
  ProfileResult,
} from "@/lib/exam-pilot/profile-result";

import {
  formatMinutes,
  type RankingResult,
  type StudyPlan,
} from "@/lib/planning/planning-types";

import {
  generateTimetable,
} from "@/lib/planning/planning-client";

import { TimetableView } from "./timetable-view";

type Props = {
  profile: ProfileResult;
  profileKey: string;
  inputSnapshot: string;
  chapters: Chapter[];
  ranking: RankingResult;
  disabled?: boolean;
};

const panel =
  "rounded-2xl border border-slate-800 bg-[#111b2e] p-5";

const field =
  "w-full rounded-xl border border-slate-700 " +
  "bg-[#0b1323] px-3 py-3 text-sm text-slate-100 " +
  "outline-none focus:border-indigo-500";

export function TimetableControls({
  profile,
  profileKey,
  inputSnapshot,
  chapters,
  ranking,
  disabled = false,
}: Props) {
  const [sessionMinutes, setSessionMinutes] = useState(50);

  const [breakMinutes, setBreakMinutes] = useState(10);

  const [revisionPercent, setRevisionPercent] = useState(15);

  const [defaultChapterMinutes, setDefaultChapterMinutes] =
    useState(90);

  const [plan, setPlan] = useState<StudyPlan | null>(null);

  const [savedVersion, setSavedVersion] =
  useState<SavedPlanVersion | null>(null);

const [storageReady, setStorageReady] =
  useState(false);

const [storageWarning, setStorageWarning] =
  useState("");

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => requestRef.current?.abort();
  }, []);
  useEffect(() => {
  setStorageReady(false);
  setStorageWarning("");
  setPlan(null);
  setSavedVersion(null);

  try {
    const saved = restoreActivePlan(
      profileKey,
      inputSnapshot
    );

    if (saved) {
      setSessionMinutes(
        saved.preferences.sessionMinutes
      );

      setBreakMinutes(
        saved.preferences.breakMinutes
      );

      setRevisionPercent(
        saved.preferences.revisionPercent
      );

      setDefaultChapterMinutes(
        saved.preferences.defaultChapterMinutes
      );

      setPlan(saved.plan);
      setSavedVersion(saved);
    }

  } catch (failure) {
    setStorageWarning(
      failure instanceof Error
        ? failure.message
        : "Unable to restore saved timetable."
    );

  } finally {
    setStorageReady(true);
  }
}, [profileKey, inputSnapshot]);

 function invalidatePlan() {
    if (savedVersion?.replanContext) {
  return;
}
  setPlan(null);
  setSavedVersion(null);
  setError("");
  setStorageWarning("");

  try {
    deactivateActivePlan(profileKey);

  } catch (failure) {
    setStorageWarning(
      failure instanceof Error
        ? `Unable to deactivate saved plan: ${failure.message}`
        : "Unable to deactivate saved plan."
    );
  }
}

  async function generate() {
    if (savedVersion?.replanContext) {
  setError(
    "An adaptive timetable is already active. " +
    "Use adaptive replanning to preserve " +
    "completed progress and remaining time."
  );

  return;
}
    if (
  busy ||
  disabled ||
  !storageReady ||
  requestRef.current
) return;

    setError("");
    setStorageWarning("");

    if (
      !Number.isInteger(sessionMinutes) ||
      sessionMinutes < 15 ||
      sessionMinutes > 90
    ) {
      setError("Session duration must be between 15 and 90 minutes.");
      return;
    }

    if (
      !Number.isInteger(breakMinutes) ||
      breakMinutes < 5 ||
      breakMinutes > 30
    ) {
      setError("Break duration must be between 5 and 30 minutes.");
      return;
    }

    if (
      !Number.isFinite(revisionPercent) ||
      revisionPercent < 0 ||
      revisionPercent > 40
    ) {
      setError("Revision allocation must be between 0% and 40%.");
      return;
    }

    if (
      !Number.isInteger(defaultChapterMinutes) ||
      defaultChapterMinutes <= 0
    ) {
      setError("Default chapter duration must be a positive integer.");
      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;
    setBusy(true);

    try {
      const result = await generateTimetable(
        {
          freeWindows: profile.time.freeWindows.map(window => ({
            start: window.start,
            end: window.end,
          })),

          availableStudyMinutes:
            profile.time.availableStudyMinutes,

          reservedBufferMinutes:
            profile.time.reservedBufferMinutes,

          chapters: ranking.rankedChapters.map(chapter => ({
            chapterId: chapter.chapterId,
            title: chapter.title,
            priorityScore: chapter.priorityScore,
            syllabusStatus: chapter.syllabusStatus,
            materialStatus: chapter.materialStatus,
            mastery: chapter.mastery,
            estimatedStudyMinutes:
              chapter.estimatedStudyMinutes,
          })),

          sessionMinutes,
          breakMinutes,
          revisionFraction: revisionPercent / 100,
          defaultChapterMinutes,
        },
        controller.signal
      );

      if (!controller.signal.aborted) {
  setPlan(result.plan);
  setSavedVersion(null);

  try {
    const saved = savePlanVersion({
      profileKey,
      inputSnapshot,
      ranking,

      preferences: {
        sessionMinutes,
        breakMinutes,
        revisionPercent,
        defaultChapterMinutes,
      },

      plan: result.plan,

      reason: savedVersion
        ? "Study timetable regenerated"
        : "Study timetable generated",
    });

    setSavedVersion(saved);

  } catch (failure) {
    setStorageWarning(
      failure instanceof Error
        ? `Timetable generated but not saved: ${failure.message}`
        : "Timetable generated but not saved."
    );
  }
}

    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(
          failure instanceof Error
            ? failure.message
            : "Unable to generate timetable."
        );
      }

    } finally {
      requestRef.current = null;

      if (!controller.signal.aborted) {
        setBusy(false);
      }
    }
  }
  function applyRevisedPlan(preview: ReplanPreview) {
  if (!savedVersion) {
    throw new Error(
      "No active timetable is available."
    );
  }

  if (
    busy ||
    disabled ||
    !storageReady ||
    requestRef.current
  ) {
    throw new Error(
      "Planning controls are currently unavailable."
    );
  }

  if (!preview.result.revisedPlan) {
    throw new Error(
      "The preview contains no revised timetable."
    );
  }

  const context = createReplanContext(
    savedVersion,
    preview
  );

  const revisedVersion = savePlanVersion({
    profileKey,
    inputSnapshot,

    ranking:
      preview.result.updatedRanking,

    preferences:
      savedVersion.preferences,

    plan:
      preview.result.revisedPlan,

    reason:
      preview.request.reason,

    replanContext:
      context,
  });

  setPlan(revisedVersion.plan);
  setSavedVersion(revisedVersion);

  setError("");
  setStorageWarning("");
}
const controlsDisabled =
  busy || disabled || !storageReady;

const hasRevisedPlan =
  Boolean(savedVersion?.replanContext);

const generationDisabled =
  controlsDisabled || hasRevisedPlan;

const currentStudyBudget =
  savedVersion?.replanContext
    ?.remainingAvailableStudyMinutes ??
  profile.time.availableStudyMinutes;

const currentBufferBudget =
  savedVersion?.replanContext
    ?.reservedBufferMinutes ??
  profile.time.reservedBufferMinutes;

  return (
    <div className="space-y-5">

      <section className={panel}>

        <div className="flex items-center gap-3">

          <CalendarDays
            size={25}
            className="text-indigo-400"
          />

          <h3 className="text-xl font-semibold">
            Generate study timetable
          </h3>

        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Convert chapter priorities into a realistic schedule
          using your saved examination time and protected
          commitments.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">

          <article className="rounded-xl bg-[#0d1525] p-4">

            <p className="text-xs text-slate-400">
              Study budget
            </p>

            <p className="mt-2 text-xl font-bold text-indigo-300">
              {formatMinutes(currentStudyBudget)}
            </p>

          </article>

          <article className="rounded-xl bg-[#0d1525] p-4">

            <p className="text-xs text-slate-400">
              Reserved buffer
            </p>

            <p className="mt-2 text-xl font-bold text-teal-300">
              {formatMinutes(currentBufferBudget)}
            </p>

          </article>

        </div>

        <div className="mt-6 flex items-center gap-2">

          <Settings2
            size={19}
            className="text-indigo-300"
          />

          <h4 className="font-semibold">
            Schedule preferences
          </h4>

        </div>

        <div className="mt-4 grid gap-5 md:grid-cols-2">

          <div>

            <label
              htmlFor="study-session-duration"
              className="mb-2 block text-sm text-slate-300"
            >
              Maximum continuous study (minutes)
            </label>

            <select
              id="study-session-duration"
              className={field}
              disabled={generationDisabled}
              value={sessionMinutes}
              onChange={event => {
                setSessionMinutes(Number(event.target.value));
                invalidatePlan();
              }}
            >
              {[15, 25, 30, 40, 50, 60, 75, 90].map(value => (
                <option key={value} value={value}>
                  {value} minutes
                </option>
              ))}
            </select>

          </div>

          <div>

            <label
              htmlFor="study-break-duration"
              className="mb-2 block text-sm text-slate-300"
            >
              Rest break duration
            </label>

            <select
              id="study-break-duration"
              className={field}

              value={breakMinutes}
              onChange={event => {
                setBreakMinutes(Number(event.target.value));
                invalidatePlan();
              }}
            >
              {[5, 10, 15, 20, 25, 30].map(value => (
                <option key={value} value={value}>
                  {value} minutes
                </option>
              ))}
            </select>

          </div>

          <div>

            <label
              htmlFor="study-revision-allocation"
              className="mb-2 block text-sm text-slate-300"
            >
              Revision allocation: {revisionPercent}%
            </label>

            <input
              id="study-revision-allocation"
              type="range"
              min={0}
              max={40}
              step={5}

              value={revisionPercent}
              onChange={event => {
                setRevisionPercent(Number(event.target.value));
                invalidatePlan();
              }}
              className="mt-3 w-full accent-indigo-500"
            />

            <p className="mt-2 text-xs text-slate-500">
              Requested revision budget:{" "}
              {formatMinutes(
                Math.floor(
  currentStudyBudget *
  revisionPercent / 100
)
              )}
            </p>

          </div>

          <div>

            <label
              htmlFor="default-chapter-duration"
              className="mb-2 block text-sm text-slate-300"
            >
              Default duration for unknown topics
            </label>

            <select
              id="default-chapter-duration"
              className={field}

              value={defaultChapterMinutes}
              onChange={event => {
                setDefaultChapterMinutes(
                  Number(event.target.value)
                );
                invalidatePlan();
              }}
            >
              {[30, 60, 90, 120, 150, 180].map(value => (
                <option key={value} value={value}>
                  {value} minutes
                </option>
              ))}
            </select>

          </div>

        </div>

        <div className="mt-5 rounded-xl border border-slate-800 bg-[#0d1525] p-4">

          <p className="text-xs leading-relaxed text-slate-400">
            This calculation uses the saved profile snapshot.
            It does not automatically account for newly elapsed
            time. Unknown durations and personal buffer
            placements remain provisional.
          </p>

        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl bg-red-500/10 p-4 text-sm text-red-300"
          >
            <AlertTriangle size={18} className="shrink-0" />
            {error}
          </div>
        )}


          {hasRevisedPlan && (
  <div className="mt-5 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4">

    <p className="font-medium text-indigo-300">
      Adaptive timetable active
    </p>

    <p className="mt-2 text-sm leading-relaxed text-slate-400">
      Your completed progress, updated chapter
      information and remaining study time have
      been preserved.

      Use the adaptive replanning section below
      to make further changes without restoring
      previously lost time.
    </p>

  </div>
)}

<button
  type="button"
  disabled={generationDisabled}
  onClick={generate}
  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
>
  {busy ? (
    <Loader2 size={18} className="animate-spin" />
  ) : (
    <CalendarDays size={18} />
  )}

  {busy
    ? "Generating timetable..."
    : plan
      ? "Regenerate timetable"
      : "Generate timetable"}

</button>

        <p className="mt-3 text-xs text-slate-500">
          Deterministic calculation. No AI credits required.
        </p>
        {!storageReady && (
  <p className="mt-4 text-sm text-slate-400">
    Restoring saved timetable...
  </p>
)}

{storageWarning && (
  <div
    role="alert"
    className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-300"
  >
    {storageWarning}
  </div>
)}

{savedVersion && (
  <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">

    <div className="flex flex-wrap items-center justify-between gap-3">

      <p className="font-semibold text-emerald-300">
        Study plan saved locally
      </p>

      <span className="rounded-lg bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
        Version {savedVersion.version}
      </span>

    </div>

    <p className="mt-3 text-xs text-slate-400">
      Saved:{" "}
      {new Date(savedVersion.updatedAt).toLocaleString()}
    </p>

    <p className="mt-2 break-all text-xs text-slate-500">
      Plan ID: {savedVersion.planId}
    </p>

    <p className="mt-3 text-xs text-slate-400">
      This timetable can be restored after refreshing
      the browser or returning to the Study Plan workspace.
    </p>

  </div>
)}

      </section>

      {plan && (
        <TimetableView
          plan={plan}
          protectedSleepMinutes={
            profile.time.protectedSleepMinutes
          }
        />
      )}

      {storageReady && savedVersion && plan && (
  <AdaptiveReplanning
    key={savedVersion.planId}
    sourcePlan={savedVersion}
    chapters={chapters}
    freeWindows={profile.time.freeWindows}
    onApply={applyRevisedPlan}
    reservedBufferMinutes={
      profile.time.reservedBufferMinutes
    }
    initialEffectiveFrom={
      profile.profile.currentTime
    }

  />
)}

      {storageReady && (
  <PlanHistory
    profileKey={profileKey}
    inputSnapshot={inputSnapshot}
    activePlanId={savedVersion?.planId ?? null}
    protectedSleepMinutes={
      profile.time.protectedSleepMinutes
    }
  />
)}

    </div>
  );
}

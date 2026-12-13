
"use client";

import { useEffect, useState } from "react";

import {
  BarChart3,
  Brain,
  Clock,
  Target,
  AlertTriangle,
  CalendarDays,
  RefreshCw,
  BookOpen,
  CheckCircle2,
  History,
} from "lucide-react";

import {
  getPracticeProfile,
} from "../../../lib/practice/practice-profile";

import {
  getAssessmentHistory,
} from "../../../lib/practice/assessment-storage";

import {
  summarizeAssessments,
} from "../../../lib/practice/assessment-summary";

import {
  loadChapters,
} from "../../../lib/planning/planning-storage";

import {
  loadPlanningState,
  createPlanningSnapshot,
} from "../../../lib/planning/plan-storage";

import {
  formatMinutes,
} from "../../../lib/planning/planning-types";

const panel =
  "rounded-2xl border border-slate-800 " +
  "bg-[#111b2e] p-5";

function percent(value: number | null) {
  return value === null
    ? "Not assessed"
    : `${(value * 100).toFixed(1)}%`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

function readProgress() {
  const profile = getPracticeProfile();

  if (!profile) return null;

  const assessments = getAssessmentHistory(
    profile.profileKey
  );

  const summary = summarizeAssessments(
    assessments
  );

  const chapters = loadChapters(
    profile.profileKey
  );

  const planning = loadPlanningState(
    profile.profileKey
  );

  const snapshot = createPlanningSnapshot(
    profile.result,
    chapters
  );

  const activePlan = planning.versions.find(
    item =>
      item.planId === planning.activePlanId &&
      item.inputSnapshot === snapshot
  ) ?? null;

  const progress =
    activePlan?.replanContext?.progress ?? [];

  const completedLearningMinutes =
    progress.reduce(
      (sum, item) =>
        sum + item.completedLearningMinutes,
      0
    );

  const completedPreparationMinutes =
    progress.reduce(
      (sum, item) =>
        sum + item.completedPreparationMinutes,
      0
    );

  return {
    profile,
    assessments,
    summary,
    chapters,
    activePlan,
    completedLearningMinutes,
    completedPreparationMinutes,

    remainingStudyMinutes:
      activePlan?.replanContext
        ?.remainingAvailableStudyMinutes ??
      activePlan?.plan.summary
        .availableStudyMinutes ??
      null,

    versions: [...planning.versions].sort(
      (a, b) => b.version - a.version
    ),
  };
}

type ProgressData = NonNullable<
  ReturnType<typeof readProgress>
>;

function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail?: string;
}) {
  return (
    <div className={panel}>
      <p className="text-sm text-slate-400">
        {label}
      </p>

      <p className="mt-3 text-2xl font-bold text-white">
        {value}
      </p>

      {detail && (
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          {detail}
        </p>
      )}
    </div>
  );
}

function MasteryHistory({
  data,
}: {
  data: ProgressData;
}) {
  const [selectedChapter, setSelectedChapter] =
    useState("");

  const availableChapters =
    data.summary.chapterSummaries;

  const chapterId = availableChapters.some(
    item => item.chapterId === selectedChapter
  )
    ? selectedChapter
    : availableChapters[0]?.chapterId ?? "";

  const history =
    data.summary.assessmentTimeline.filter(
      item => item.chapterId === chapterId
    );

  const width = 640;
  const height = 240;
  const left = 55;
  const right = 25;
  const top = 25;
  const bottom = 40;

  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;

  const points = history.map((item, index) => ({
    ...item,

    x:
      history.length === 1
        ? left + chartWidth / 2
        : left +
          index * chartWidth /
          (history.length - 1),

    y:
      top +
      (1 - item.updatedMastery) * chartHeight,
  }));

  const path = points.map(
    (point, index) =>
      `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`
  ).join(" ");

  return (
    <section className={panel}>

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-3">
          <BarChart3
            size={22}
            className="text-violet-400"
          />

          <h4 className="font-semibold">
            Recorded mastery history
          </h4>
        </div>

        {availableChapters.length > 0 && (
          <select
            aria-label="Select chapter history"
            value={chapterId}
            onChange={event =>
              setSelectedChapter(event.target.value)
            }
            className="rounded-lg border border-slate-700 bg-[#0d1525] px-3 py-2 text-sm"
          >
            {availableChapters.map(chapter => (
              <option
                key={chapter.chapterId}
                value={chapter.chapterId}
              >
                {chapter.chapterTitle}
              </option>
            ))}
          </select>
        )}

      </div>

      {history.length === 0 ? (
        <p className="mt-6 text-sm text-slate-400">
          Complete a practice assessment to
          establish your first mastery estimate.
        </p>
      ) : (
        <>

          <div className="mt-6 overflow-x-auto">

            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label="Historical mastery estimates"
              className="w-full min-w-[300px]"
            >

              {[0, 25, 50, 75, 100].map(value => {
                const y =
                  top +
                  (1 - value / 100) * chartHeight;

                return (
                  <g key={value}>

                    <line
                      x1={left}
                      x2={width - right}
                      y1={y}
                      y2={y}
                      stroke="#334155"
                      strokeDasharray="4 5"
                    />

                    <text
                      x={left - 10}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="#94a3b8"
                    >
                      {value}%
                    </text>

                  </g>
                );
              })}

              {points.length > 1 && (
                <path
                  d={path}
                  fill="none"
                  stroke="#a78bfa"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              )}

              {points.map((point, index) => (
                <g key={point.assessmentId}>

                  <circle
                    cx={point.x}
                    cy={point.y}
                    r="5"
                    fill="#a78bfa"
                    stroke="#111b2e"
                    strokeWidth="2"
                  >
                    <title>
                      {formatDate(point.recordedAt)}
                      {" — "}
                      {percent(point.updatedMastery)}
                    </title>
                  </circle>

                  {(
                    points.length <= 8 ||
                    index === points.length - 1
                  ) && (
                    <text
                      x={point.x}
                      y={point.y - 12}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#c4b5fd"
                    >
                      {percent(point.updatedMastery)}
                    </text>
                  )}

                  {(
                    points.length <= 8 ||
                    index === 0 ||
                    index === points.length - 1
                  ) && (
                    <text
                      x={point.x}
                      y={height - 12}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#94a3b8"
                    >
                      Attempt {index + 1}
                    </text>
                  )}

                </g>
              ))}

            </svg>

          </div>

          <div className="mt-4 flex flex-wrap justify-between gap-3 text-sm">

            <div>
              <p className="text-slate-400">
                First recorded estimate
              </p>

              <p className="mt-1 font-semibold">
                {percent(history[0].updatedMastery)}
              </p>
            </div>

            <div>
              <p className="text-slate-400">
                Latest recorded estimate
              </p>

              <p className="mt-1 font-semibold text-violet-300">
                {percent(
                  history[history.length - 1]
                    .updatedMastery
                )}
              </p>
            </div>

          </div>

          <p className="mt-5 text-xs leading-relaxed text-slate-500">
            These are recorded heuristic estimates,
            not validated measurements of learning.
            Repeated questions and legacy assessment
            records may affect comparability.
          </p>

        </>
      )}

    </section>
  );
}

export function ProgressWorkspace() {
  const [data, setData] =
    useState<ProgressData | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  function refresh() {
    setLoading(true);
    setError("");

    try {
      setData(readProgress());
    } catch (failure) {
      setData(null);

      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to retrieve progress data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();

    window.addEventListener(
      "storage",
      refresh
    );

    return () => {
      window.removeEventListener(
        "storage",
        refresh
      );
    };
  }, []);

  if (loading) {
    return (
      <div className={panel}>
        <p className="text-slate-400">
          Loading saved progress...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={panel}>
        <p role="alert" className="text-red-300">
          {error}
        </p>

        <button
          type="button"
          onClick={refresh}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className={panel}>
        <Brain
          size={30}
          className="text-violet-400"
        />

        <h3 className="mt-4 text-xl font-semibold">
          No student profile
        </h3>

        <p className="mt-3 text-sm text-slate-400">
          Complete student onboarding before
          tracking your academic progress.
        </p>
      </div>
    );
  }

  const {
    profile,
    summary,
    activePlan,
    assessments,
    versions,
  } = data;

  return (
    <div className="space-y-6">

      {/* Dashboard header */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <div className="flex items-center gap-3">
            <BarChart3
              size={28}
              className="text-violet-400"
            />

            <h3 className="text-2xl font-bold">
              Learning progress
            </h3>
          </div>

          <p className="mt-2 text-sm text-slate-400">
            {profile.studentName}
            {" · "}
            {profile.subject}
          </p>

        </div>

        <button
          type="button"
          onClick={refresh}
          className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm hover:bg-slate-800"
        >
          <RefreshCw size={16} />
          Refresh progress
        </button>

      </div>

      {/* Primary metrics */}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">

        <Metric
          label="Saved assessments"
          value={summary.totalAssessments}
          detail={`${summary.totalQuestions} assigned questions`}
        />

        <Metric
          label="Average recorded mastery"
          value={percent(summary.averageMastery)}
          detail="Assessed chapters only"
        />

        <Metric
          label="Recorded learning time"
          value={formatMinutes(
            data.completedLearningMinutes
          )}
          detail={
            activePlan
              ? "Reported progress in active plan"
              : "No active timetable"
          }
        />

        <Metric
          label="Remaining study budget"
          value={
            data.remainingStudyMinutes === null
              ? "Not planned"
              : formatMinutes(
                  data.remainingStudyMinutes
                )
          }
          detail="Budget recorded in active timetable"
        />

      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">

        <Metric
          label="Aggregate raw accuracy"
          value={percent(
            summary.averageRawAccuracy
          )}
          detail={`${summary.awardedMarks}/${summary.totalMarks} marks across saved attempts`}
        />

        <Metric
          label="Chapters assessed"
          value={summary.chaptersAssessed}
        />

        <Metric
          label="Chapters needing attention"
          value={
            summary.chaptersRequiringAttention
          }
        />

        <Metric
          label="Recommended practice"
          value={formatMinutes(
            summary.recommendedPracticeMinutes
          )}
          detail="Latest recommendation per chapter"
        />

      </div>

      {/* Historical chart */}

      <MasteryHistory data={data} />

      {/* Chapter-level mastery */}

      <section className={panel}>

        <div className="flex items-center gap-3">

          <Brain
            size={22}
            className="text-violet-400"
          />

          <h4 className="font-semibold">
            Chapter-wise mastery
          </h4>

        </div>

        {summary.chapterSummaries.length === 0 ? (
          <p className="mt-5 text-sm text-slate-400">
            No completed assessments yet.
          </p>
        ) : (
          <div className="mt-5 space-y-4">

            {summary.chapterSummaries.map(chapter => (
              <article
                key={chapter.chapterId}
                className="rounded-xl border border-slate-800 bg-[#0d1525] p-4"
              >

                <div className="flex flex-wrap items-center justify-between gap-3">

                  <div>

                    <h5 className="font-semibold">
                      {chapter.chapterTitle}
                    </h5>

                    <p className="mt-1 text-xs text-slate-400">
                      {chapter.assessmentCount}
                      {" saved assessment(s)"}
                    </p>

                  </div>

                  <p className="text-xl font-bold text-violet-300">
                    {percent(chapter.currentMastery)}
                  </p>

                </div>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">

                  <div
                    className="h-full rounded-full bg-violet-500"
                    style={{
                      width: `${chapter.currentMastery * 100}%`,
                    }}
                  />

                </div>

                <div className="mt-4 grid grid-cols-2 gap-4 text-sm md:grid-cols-4">

                  <div>
                    <p className="text-xs text-slate-400">
                      Latest accuracy
                    </p>
                    <p className="mt-1 font-medium">
                      {percent(chapter.latestAccuracy)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">
                      Evidence confidence
                    </p>
                    <p className="mt-1 font-medium">
                      {percent(chapter.evidenceConfidence)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">
                      Weak concepts
                    </p>
                    <p className="mt-1 font-medium">
                      {chapter.weakConceptCount}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">
                      Recommended practice
                    </p>
                    <p className="mt-1 font-medium">
                      {formatMinutes(
                        chapter.recommendedPracticeMinutes
                      )}
                    </p>
                  </div>

                </div>

                <div className="mt-4 flex items-center gap-2 text-xs">

                  {chapter.demonstratedMastery ? (
                    <>
                      <CheckCircle2
                        size={15}
                        className="text-emerald-400"
                      />
                      <span className="text-emerald-300">
                        Mastery demonstrated in assessment
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle
                        size={15}
                        className="text-amber-400"
                      />
                      <span className="text-amber-300">
                        Independent mastery not established
                      </span>
                    </>
                  )}

                </div>

              </article>
            ))}

          </div>
        )}

      </section>

      {/* Weak concepts */}

      <section className={panel}>

        <div className="flex items-center gap-3">

          <Target
            size={22}
            className="text-amber-400"
          />

          <h4 className="font-semibold">
            Concepts requiring attention
          </h4>

        </div>

        {summary.weakConcepts.length === 0 ? (
          <p className="mt-5 text-sm text-slate-400">
            No weak concepts recorded in the latest
            saved assessments. This does not establish
            complete syllabus mastery.
          </p>
        ) : (
          <div className="mt-5 space-y-3">

            {summary.weakConcepts.map(concept => (
              <div
                key={`${concept.assessmentId}:${concept.concept}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/10 bg-amber-500/5 p-4"
              >

                <div>

                  <p className="font-medium text-amber-200">
                    {concept.concept}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {concept.chapterTitle}
                    {" · "}
                    {concept.questionCount}
                    {" question(s)"}
                  </p>

                </div>

                <p className="text-sm font-semibold text-amber-300">
                  {percent(concept.evidenceScore)}
                  {" evidence score"}
                </p>

              </div>
            ))}

          </div>
        )}

      </section>

      {/* Active timetable */}

      <section className={panel}>

        <div className="flex items-center gap-3">

          <CalendarDays
            size={22}
            className="text-indigo-400"
          />

          <h4 className="font-semibold">
            Study plan progress
          </h4>

        </div>

        {!activePlan ? (
          <p className="mt-5 text-sm text-slate-400">
            Generate a study timetable to track
            scheduled work and reported completion.
          </p>
        ) : (
          <>

            <p className="mt-4 text-sm text-indigo-300">
              Active timetable — Version {activePlan.version}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">

              {[
                {
                  label: "Scheduled study",
                  value: activePlan.plan.summary
                    .scheduledStudyMinutes,
                },
                {
                  label: "Recorded learning",
                  value: data.completedLearningMinutes,
                },
                {
                  label: "Recorded preparation",
                  value: data.completedPreparationMinutes,
                },
                {
                  label: "Scheduled revision",
                  value: activePlan.plan.summary
                    .scheduledRevisionMinutes,
                },
              ].map(item => (
                <div
                  key={item.label}
                  className="rounded-xl bg-[#0d1525] p-4"
                >

                  <p className="text-xs text-slate-400">
                    {item.label}
                  </p>

                  <p className="mt-2 text-xl font-bold">
                    {formatMinutes(item.value)}
                  </p>

                </div>
              ))}

            </div>

            <div className="mt-5 space-y-3">

              {(activePlan.replanContext?.progress ?? [])
                .filter(item =>
                  item.completedLearningMinutes > 0 ||
                  item.completedPreparationMinutes > 0 ||
                  item.additionalPracticeMinutes > 0
                )
                .map(item => {

                  const chapter =
                    activePlan.replanContext?.chapters.find(
                      value =>
                        value.chapterId === item.chapterId
                    );

                  return (
                    <div
                      key={item.chapterId}
                      className="rounded-xl border border-slate-800 bg-[#0d1525] p-4"
                    >

                      <h5 className="font-medium">
                        {chapter?.title ?? item.chapterId}
                      </h5>

                      <div className="mt-3 grid gap-2 text-xs text-slate-400 md:grid-cols-3">

                        <span>
                          Learning:{" "}
                          {formatMinutes(
                            item.completedLearningMinutes
                          )}
                        </span>

                        <span>
                          Preparation:{" "}
                          {formatMinutes(
                            item.completedPreparationMinutes
                          )}
                        </span>

                        <span>
                          Additional practice:{" "}
                          {formatMinutes(
                            item.additionalPracticeMinutes
                          )}
                        </span>

                      </div>

                    </div>
                  );
                })}

            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Completed time is student-reported
              progress preserved in the active plan.
              Scheduled revision is not completed
              revision. The saved budget is not a
              live countdown.
            </p>

          </>
        )}

      </section>

      {/* Assessment history */}

      <section className={panel}>

        <div className="flex items-center gap-3">

          <BookOpen
            size={22}
            className="text-violet-400"
          />

          <h4 className="font-semibold">
            Assessment history
          </h4>

        </div>

        {assessments.length === 0 ? (
          <p className="mt-5 text-sm text-slate-400">
            No saved assessments.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">

            <table className="w-full min-w-[650px] text-left text-sm">

              <thead className="text-xs text-slate-400">

                <tr className="border-b border-slate-700">

                  <th className="p-3">Chapter</th>
                  <th className="p-3">Marks</th>
                  <th className="p-3">Mastery</th>
                  <th className="p-3">Confidence</th>
                  <th className="p-3">Recorded</th>

                </tr>

              </thead>

              <tbody>

                {assessments.map(item => (
                  <tr
                    key={item.assessmentId}
                    className="border-b border-slate-800"
                  >

                    <td className="p-3 font-medium">
                      {item.chapterTitle}
                    </td>

                    <td className="p-3">
                      {item.awardedMarks}/{item.totalMarks}
                    </td>

                    <td className="p-3 text-violet-300">
                      {percent(item.updatedMastery)}
                    </td>

                    <td className="p-3">
                      {percent(item.evidenceConfidence)}
                    </td>

                    <td className="p-3 text-xs text-slate-400">
                      {formatDate(item.recordedAt)}
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>
        )}

      </section>

      {/* Timetable history */}

      <section className={panel}>

        <div className="flex items-center gap-3">

          <History
            size={22}
            className="text-indigo-400"
          />

          <h4 className="font-semibold">
            Timetable revision history
          </h4>

        </div>

        {versions.length === 0 ? (
          <p className="mt-5 text-sm text-slate-400">
            No timetable versions saved.
          </p>
        ) : (
          <div className="mt-5 space-y-3">

            {versions.map(version => {

              const isActive =
                version.planId === activePlan?.planId;

              return (
                <article
                  key={version.planId}
                  className={`rounded-xl border p-4 ${
                    isActive
                      ? "border-indigo-500/30 bg-indigo-500/5"
                      : "border-slate-800 bg-[#0d1525]"
                  }`}
                >

                  <div className="flex flex-wrap items-center justify-between gap-3">

                    <h5 className="font-semibold">
                      Version {version.version}
                    </h5>

                    <span className={
                      isActive
                        ? "text-xs font-medium text-indigo-300"
                        : "text-xs text-slate-500"
                    }>
                      {isActive ? "Active" : "Historical"}
                    </span>

                  </div>

                  <p className="mt-3 text-sm text-slate-300">
                    {version.reason}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">

                    <span className="flex items-center gap-2">
                      <Clock size={14} />
                      {formatMinutes(
                        version.plan.summary
                          .availableStudyMinutes
                      )}
                      {" study budget"}
                    </span>

                    <span>
                      {version.plan.summary.totalSessions}
                      {" scheduled sessions"}
                    </span>

                    <span>
                      {formatDate(version.createdAt)}
                    </span>

                  </div>

                </article>
              );
            })}

          </div>
        )}

      </section>

      {/* Transparency */}

      <section className="rounded-xl border border-slate-800 bg-[#0d1525] p-5">

        <h4 className="text-sm font-semibold text-slate-300">
          How to interpret your progress
        </h4>

        <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-slate-500">

          {summary.limitations.map(limitation => (
            <li key={limitation}>
              {limitation}
            </li>
          ))}

          <li>
            Older assessment records may predate
            improvements to unanswered-question
            confidence handling.
          </li>

          <li>
            Progress is stored locally in this browser
            and is not yet synchronized with Eve
            agent sessions.
          </li>

        </ul>

      </section>

    </div>
  );
}

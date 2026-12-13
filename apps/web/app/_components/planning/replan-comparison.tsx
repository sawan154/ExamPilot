"use client";

import {
  ArrowRight,
  GitCompare,
  AlertTriangle,
} from "lucide-react";

import type {
  SavedPlanVersion,
} from "@/lib/planning/plan-types";

import type {
  ReplanPreview,
} from "@/lib/planning/replan-types";

import {
  formatMinutes,
} from "@/lib/planning/planning-types";

type Props = {
  sourcePlan: SavedPlanVersion;
  preview: ReplanPreview;
};

export function ReplanComparison({
  sourcePlan,
  preview,
}: Props) {
  const result = preview.result;

  const previous = sourcePlan.plan.summary;

  const revised = result.revisedPlan?.summary;

  const metrics = [
    {
      label: "Available study budget",
      before: formatMinutes(
        previous.availableStudyMinutes
      ),
      after: formatMinutes(
        result.remainingAvailableStudyMinutes
      ),
    },
    {
      label: "Scheduled preparation",
      before: formatMinutes(
        previous.scheduledStudyMinutes
      ),
      after: revised
        ? formatMinutes(revised.scheduledStudyMinutes)
        : "No timetable",
    },
    {
      label: "Scheduled revision",
      before: formatMinutes(
        previous.scheduledRevisionMinutes
      ),
      after: revised
        ? formatMinutes(revised.scheduledRevisionMinutes)
        : "No timetable",
    },
    {
      label: "Total sessions",
      before: String(previous.totalSessions),
      after: revised
        ? String(revised.totalSessions)
        : "No timetable",
    },
  ];

  return (
    <section className="space-y-5 rounded-xl border border-indigo-500/20 bg-[#0d1525] p-5">

      <div className="flex items-center gap-3">

        <GitCompare
          size={23}
          className="text-indigo-400"
        />

        <h4 className="text-lg font-semibold">
          Original versus revised plan
        </h4>

      </div>

      <p className="text-sm text-slate-400">
        {result.reason}
      </p>

      <div className="grid gap-3 md:grid-cols-2">

        {metrics.map(metric => (
          <div
            key={metric.label}
            className="rounded-xl border border-slate-800 bg-[#111b2e] p-4"
          >

            <p className="text-xs text-slate-400">
              {metric.label}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-3">

              <span className="text-lg font-semibold text-slate-400">
                {metric.before}
              </span>

              <ArrowRight
                size={18}
                className="text-indigo-400"
              />

              <span className="text-lg font-semibold text-indigo-300">
                {metric.after}
              </span>

            </div>

          </div>
        ))}

      </div>

      <div className="grid gap-3 sm:grid-cols-2">

        <div className="rounded-xl bg-emerald-500/5 p-4">

          <p className="text-xs text-slate-400">
            Completed learning preserved
          </p>

          <p className="mt-2 text-2xl font-bold text-emerald-300">
            {formatMinutes(
              result.totalCompletedLearningMinutes
            )}
          </p>

        </div>

        <div className="rounded-xl bg-indigo-500/5 p-4">

          <p className="text-xs text-slate-400">
            Estimated remaining learning workload
          </p>

          <p className="mt-2 text-2xl font-bold text-indigo-300">
            {formatMinutes(
              result.totalRemainingLearningMinutes
            )}
          </p>

        </div>

      </div>

      <h5 className="font-semibold">
        Chapter changes
      </h5>

      {result.changes.length === 0 && (
        <p className="text-sm text-slate-400">
          No mastery, material or syllabus changes supplied.
        </p>
      )}

      {result.changes.map(change => (
        <article
          key={change.chapterId}
          className="space-y-2 rounded-xl border border-slate-800 p-4"
        >

          <p className="font-medium">
            {change.title}
          </p>

          {change.previousMastery !== change.updatedMastery && (
            <p className="text-sm text-indigo-300">

              Mastery:{" "}

              {change.previousMastery === null
                ? "Unknown"
                : `${Math.round(change.previousMastery * 100)}%`}

              {" → "}

              {change.updatedMastery === null
                ? "Unknown"
                : `${Math.round(change.updatedMastery * 100)}%`}

            </p>
          )}

          {change.previousMaterialStatus !==
            change.updatedMaterialStatus && (
            <p className="text-sm text-emerald-300">

              Materials: {change.previousMaterialStatus}
              {" → "}
              {change.updatedMaterialStatus}

            </p>
          )}

          {change.previousSyllabusStatus !==
            change.updatedSyllabusStatus && (
            <p className="text-sm text-amber-300">

              Syllabus: {change.previousSyllabusStatus}
              {" → "}
              {change.updatedSyllabusStatus}

            </p>
          )}

          {change.additionalPracticeMinutes > 0 && (
            <p className="text-sm text-purple-300">
              Additional practice:{" "}
              {formatMinutes(
                change.additionalPracticeMinutes
              )}
            </p>
          )}

        </article>
      ))}

      <h5 className="font-semibold">
        Remaining chapter workload
      </h5>

      <div className="overflow-x-auto">

        <table className="w-full text-left text-sm">

          <thead className="text-xs text-slate-400">

            <tr>
              <th className="p-3">Chapter</th>
              <th className="p-3">Completed</th>
              <th className="p-3">Extra practice</th>
              <th className="p-3">Remaining</th>
            </tr>

          </thead>

          <tbody>

            {result.progressSummary.map(item => (
              <tr
                key={item.chapterId}
                className="border-t border-slate-800"
              >

                <td className="p-3">
                  {item.title}
                </td>

                <td className="p-3 text-emerald-300">
                  {formatMinutes(
                    item.completedLearningMinutes
                  )}
                </td>

                <td className="p-3 text-purple-300">
                  {formatMinutes(
                    item.additionalPracticeMinutes
                  )}
                </td>

                <td className="p-3 text-indigo-300">
                  {formatMinutes(
                    item.remainingLearningMinutes
                  )}
                </td>

              </tr>
            ))}

          </tbody>

        </table>

      </div>

      {result.revisedPlan && (
        <details className="rounded-xl border border-slate-800 p-4">

          <summary className="cursor-pointer font-medium text-indigo-300">
            Preview revised timetable
            {" "}
            ({result.revisedPlan.sessions.length} sessions)
          </summary>

          <div className="mt-4 max-h-[500px] space-y-3 overflow-y-auto">

            {result.revisedPlan.sessions.map(session => (
              <article
                key={session.sessionId}
                className="rounded-xl bg-[#111b2e] p-3"
              >

                <p className="text-sm font-medium">
                  {session.title}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  {new Date(session.start).toLocaleString()}
                  {" - "}
                  {new Date(session.end).toLocaleString()}
                </p>

                <p className="mt-1 text-xs text-indigo-300">
                  {formatMinutes(session.durationMinutes)}
                </p>

              </article>
            ))}

          </div>

        </details>
      )}

      {!result.revisedPlan && (
        <p className="text-sm text-amber-300">
          No remaining chapter-learning timetable
          was generated.
        </p>
      )}

      {result.warnings.length > 0 && (
        <div className="space-y-2 rounded-xl bg-amber-500/5 p-4">

          <div className="flex items-center gap-2 text-amber-300">

            <AlertTriangle size={18} />

            <h5 className="font-medium">
              Planning warnings
            </h5>

          </div>

          {result.warnings.map((warning, index) => (
            <p
              key={index}
              className="text-xs text-slate-400"
            >
              {warning}
            </p>
          ))}

        </div>
      )}

      <p className="text-xs text-slate-500">
        Remaining workload is an estimate and may include
        blocked or unverified chapters. It is not equivalent
        to scheduled preparation time.
      </p>

      <p className="text-xs text-amber-300">
        Preview only. Your active timetable has not changed.
      </p>

    </section>
  );
}
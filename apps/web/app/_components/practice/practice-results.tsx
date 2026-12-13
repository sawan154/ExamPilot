"use client";

import {
  CheckCircle2,
  AlertTriangle,
  Target,
  Brain,
  RotateCcw,
} from "lucide-react";

import type {
  PracticeResult,
} from "../../../lib/practice/practice-types";

type Props = {
  result: PracticeResult;
  onRestart: () => void;
};

function percent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

export function PracticeResults({
  result,
  onRestart,
}: Props) {
  const metrics = [
    {
      label: "Marks obtained",
      value:
        `${result.awardedMarks}/${result.totalMarks}`,
    },
    {
      label: "Raw accuracy",
      value: percent(result.rawAccuracy),
    },
    {
      label: "Independent evidence score",
      value: percent(result.assessmentScore),
    },
    {
      label: "Evidence confidence",
      value: percent(result.evidenceConfidence),
    },
  ];

  return (
    <div className="space-y-6">

      <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-6">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-7 w-7 text-emerald-400" />

          <div>
            <h2 className="text-xl font-semibold text-white">
              Assessment completed
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              {result.chapterTitle} · Curated assessment
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(metric => (
          <div
            key={metric.label}
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-5"
          >
            <p className="text-sm text-slate-400">
              {metric.label}
            </p>

            <p className="mt-2 text-3xl font-bold text-white">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="mb-5 flex items-center gap-2">
          <Brain className="h-5 w-5 text-violet-400" />

          <h3 className="font-semibold text-white">
            Mastery analysis
          </h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">

          <div>
            <p className="text-sm text-slate-400">
              Previous mastery
            </p>

            <p className="mt-2 text-2xl font-semibold text-white">
              {result.previousMastery === null
                ? "Unknown"
                : percent(result.previousMastery)}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-400">
              Updated mastery
            </p>

            <p className="mt-2 text-2xl font-semibold text-violet-400">
              {percent(result.updatedMastery)}
            </p>
          </div>

        </div>

        <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-violet-500"
            style={{
              width: `${result.updatedMastery * 100}%`,
            }}
          />
        </div>

        <p className="mt-4 text-sm text-slate-400">
          {result.demonstratedMastery
            ? "Mastery demonstrated in this assessment."
            : "Independent mastery has not yet been demonstrated."}
        </p>

        <p className="mt-2 text-xs text-slate-500">
          Mastery and confidence are planning heuristics,
          not validated psychological measurements.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <h3 className="mb-5 font-semibold text-white">
          Concept-level performance
        </h3>

        <div className="space-y-4">
          {result.concepts.map(concept => (
            <div key={concept.concept}>

              <div className="mb-2 flex justify-between gap-3 text-sm">
                <span className="text-slate-300">
                  {concept.concept}
                </span>

                <span className="text-white">
                  {percent(concept.evidenceScore)}
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full ${
                    concept.evidenceScore < 0.5
                      ? "bg-red-400"
                      : "bg-emerald-400"
                  }`}
                  style={{
                    width:
                      `${concept.evidenceScore * 100}%`,
                  }}
                />
              </div>

            </div>
          ))}
        </div>
      </div>

      {result.weakConcepts.length > 0 && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6">

          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-400" />

            <h3 className="font-semibold text-amber-300">
              Concepts requiring attention
            </h3>
          </div>

          <div className="flex flex-wrap gap-2">
            {result.weakConcepts.map(concept => (
              <span
                key={concept.concept}
                className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-sm text-amber-200"
              >
                {concept.concept}
              </span>
            ))}
          </div>

        </div>
      )}

      <div className="rounded-2xl border border-violet-500/20 bg-violet-500/5 p-6">

        <div className="mb-3 flex items-center gap-2">
          <Target className="h-5 w-5 text-violet-400" />

          <h3 className="font-semibold text-white">
            Recommended next action
          </h3>
        </div>

        <p className="text-slate-300">
          {result.recommendedAction}
        </p>

        {result.replanRecommended && (
          <div className="mt-4 space-y-2">

            <p className="font-medium text-violet-300">
              Additional practice:
              {" "}
              {result.remediationEstimateMinutes}
              {" "}minutes
            </p>

            <p className="text-sm text-slate-400">
              Study plan revision is recommended.
              The current timetable has not been changed.
            </p>

            <p className="text-xs text-slate-500">
              {result.remediationEstimateBasis}
            </p>

          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">

        <h3 className="mb-5 font-semibold text-white">
          Question-by-question feedback
        </h3>

        <div className="space-y-3">
          {result.gradedAnswers.map((answer, index) => (
            <div
              key={answer.questionId}
              className="rounded-xl border border-slate-800 bg-slate-950/40 p-4"
            >

              <div className="flex flex-wrap items-center justify-between gap-2">

                <span className="font-medium text-white">
                  Q{index + 1}. {answer.concept}
                </span>

                <span
                  className={
                    answer.correct
                      ? "text-emerald-400"
                      : "text-red-400"
                  }
                >
                  {answer.awardedMarks}/
                  {answer.maximumMarks}
                </span>

              </div>

              <p className="mt-2 text-xs uppercase tracking-wide text-slate-500">
                Assistance: {answer.assistance}
              </p>

              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {answer.feedback}
              </p>

            </div>
          ))}
        </div>

      </div>

      <button
        type="button"
        onClick={onRestart}
        className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-medium text-white hover:bg-violet-500"
      >
        <RotateCcw className="h-4 w-4" />
        Start another assessment
      </button>

    </div>
  );
}
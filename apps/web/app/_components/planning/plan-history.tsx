"use client";

import { useEffect, useState } from "react";

import {
  History,
  CalendarDays,
  AlertTriangle,
  Clock,
} from "lucide-react";

import {
  getPlanHistory,
} from "@/lib/planning/plan-storage";

import type {
  SavedPlanVersion,
} from "@/lib/planning/plan-types";

import {
  formatMinutes,
} from "@/lib/planning/planning-types";

import { TimetableView } from "./timetable-view";

type Props = {
  profileKey: string;
  inputSnapshot: string;
  activePlanId: string | null;
  protectedSleepMinutes: number;
};

export function PlanHistory({
  profileKey,
  inputSnapshot,
  activePlanId,
  protectedSleepMinutes,
}: Props) {
  const [versions, setVersions] =
    useState<SavedPlanVersion[]>([]);

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const [error, setError] = useState("");

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError("");
    setSelectedId(null);

    try {
      setVersions(getPlanHistory(profileKey));
    } catch (failure) {
      setVersions([]);

      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to load plan history."
      );
    } finally {
      setLoading(false);
    }
  }, [profileKey, inputSnapshot, activePlanId]);

  const selected = versions.find(
    version => version.planId === selectedId
  );

  return (
    <section className="space-y-5 rounded-2xl border border-slate-800 bg-[#111b2e] p-5">

      <div className="flex items-center gap-3">

        <History
          size={24}
          className="text-indigo-400"
        />

        <h3 className="text-xl font-semibold">
          Study plan history
        </h3>

        <span className="ml-auto text-xs text-slate-400">
          {versions.length} versions
        </span>

      </div>

      <p className="text-sm leading-relaxed text-slate-400">
        Review previous timetable versions and compare
        how your preparation strategy has changed.
        Historical plans are read-only.
      </p>

      {loading && (
        <p className="text-sm text-slate-400">
          Loading saved plans...
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-red-500/10 p-4 text-sm text-red-300"
        >
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {!loading && !error && versions.length === 0 && (
        <div className="rounded-xl border border-slate-800 bg-[#0d1525] p-5">

          <p className="text-sm text-slate-400">
            No saved timetable versions yet.
            Generate a timetable to create your first version.
          </p>

        </div>
      )}

      <div className="space-y-3">

        {versions.map(version => {
          const active =
            version.planId === activePlanId &&
            version.inputSnapshot === inputSnapshot;

          const outdated =
            version.inputSnapshot !== inputSnapshot;

          const expanded =
            version.planId === selectedId;

          return (
            <article
              key={version.planId}
              className="rounded-xl border border-slate-800 bg-[#0d1525] p-4"
            >

              <div className="flex flex-wrap items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-indigo-500/10 font-bold text-indigo-300">
                  V{version.version}
                </div>

                <div className="min-w-0 flex-1">

                  <p className="font-medium text-slate-100">
                    {version.reason}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(
                      version.createdAt
                    ).toLocaleString()}
                  </p>

                </div>

                {active ? (
                  <span className="rounded-lg bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
                    Active
                  </span>
                ) : outdated ? (
                  <span className="rounded-lg bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
                    Outdated inputs
                  </span>
                ) : (
                  <span className="rounded-lg bg-slate-800 px-3 py-1 text-xs text-slate-400">
                    Historical
                  </span>
                )}

              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">

                <div>
                  <p className="text-xs text-slate-500">
                    Study budget
                  </p>

                  <p className="mt-1 font-semibold text-indigo-300">
                    {formatMinutes(
                      version.plan.summary.availableStudyMinutes
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Scheduled preparation
                  </p>

                  <p className="mt-1 font-semibold text-emerald-300">
                    {formatMinutes(
                      version.plan.summary.scheduledStudyMinutes
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Revision
                  </p>

                  <p className="mt-1 font-semibold text-amber-300">
                    {formatMinutes(
                      version.plan.summary.scheduledRevisionMinutes
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Sessions
                  </p>

                  <p className="mt-1 font-semibold text-purple-300">
                    {version.plan.summary.totalSessions}
                  </p>
                </div>

              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-400">

                <span className="rounded-lg bg-slate-800 px-2 py-1">
                  Study: {version.preferences.sessionMinutes} min
                </span>

                <span className="rounded-lg bg-slate-800 px-2 py-1">
                  Break: {version.preferences.breakMinutes} min
                </span>

                <span className="rounded-lg bg-slate-800 px-2 py-1">
                  Revision: {version.preferences.revisionPercent}%
                </span>

              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedId(
                    expanded ? null : version.planId
                  )
                }
                className="mt-4 flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-indigo-300 hover:bg-slate-800"
              >
                <CalendarDays size={16} />

                {expanded
                  ? "Close timetable"
                  : "View timetable"}
              </button>

            </article>
          );
        })}

      </div>

      {selected && (
        <div className="space-y-4 border-t border-slate-800 pt-5">

          <div className="flex items-start gap-3 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4">

            <Clock
              size={20}
              className="shrink-0 text-indigo-300"
            />

            <div>

              <p className="font-medium text-indigo-300">
                Viewing saved version {selected.version}
              </p>

              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                This is a read-only historical timetable.
                Viewing it does not replace the active plan
                or modify completed study progress.
              </p>

            </div>

          </div>

          {selected.inputSnapshot === inputSnapshot ? (
            <TimetableView
              plan={selected.plan}
              protectedSleepMinutes={protectedSleepMinutes}
            />
          ) : (
            <div className="space-y-3">

              <p className="text-sm text-amber-300">
                This version was generated from different
                planning inputs. Its original sessions
                are shown below without current-profile
                sleep statistics.
              </p>

              {selected.plan.sessions.map(session => (
                <article
                  key={session.sessionId}
                  className="rounded-xl border border-slate-800 bg-[#0d1525] p-3"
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
          )}

        </div>
      )}

      <p className="text-xs text-slate-500">
        Up to 20 recent timetable versions are retained
        locally for this examination.
      </p>

    </section>
  );
}
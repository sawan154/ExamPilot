"use client";

import {
  CalendarDays,
  Clock,
  AlertTriangle,
  BookOpen,
  Brain,
  Coffee,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

import {
  formatMinutes,
  type StudyPlan,
} from "@/lib/planning/planning-types";

type Session = StudyPlan["sessions"][number];

type Props = {
  plan: StudyPlan;
  protectedSleepMinutes: number;
};

const panel =
  "rounded-2xl border border-slate-800 bg-[#111b2e] p-5";

const sessionStyles: Record<
  Session["kind"],
  { label: string; color: string; icon: typeof BookOpen }
> = {
  study: {
    label: "Study",
    color: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
    icon: BookOpen,
  },

  practice: {
    label: "Independent practice",
    color: "border-purple-500/30 bg-purple-500/10 text-purple-300",
    icon: Brain,
  },

  diagnostic: {
    label: "Diagnostic assessment",
    color: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
    icon: Brain,
  },

  material_recovery: {
    label: "Material recovery",
    color: "border-orange-500/30 bg-orange-500/10 text-orange-300",
    icon: AlertTriangle,
  },

  syllabus_verification: {
    label: "Syllabus verification",
    color: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    icon: ShieldCheck,
  },

  revision: {
    label: "Active recall and revision",
    color: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    icon: Brain,
  },

  break: {
    label: "Rest break",
    color: "border-slate-700 bg-slate-800 text-slate-300",
    icon: Coffee,
  },

  personal_buffer: {
    label: "Personal buffer",
    color: "border-teal-500/30 bg-teal-500/10 text-teal-300",
    icon: Coffee,
  },
};

function isPreparation(session: Session) {
  return (
    session.kind !== "break" &&
    session.kind !== "personal_buffer"
  );
}

function localDate(timestamp: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(timestamp));
}

function localTime(timestamp: string) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(timestamp));
}

function groupSessions(sessions: Session[]) {
  const groups = new Map<string, Session[]>();

  const ordered = [...sessions].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start)
  );

  for (const session of ordered) {
    const date = localDate(session.start);

    const existing = groups.get(date) ?? [];

    existing.push(session);
    groups.set(date, existing);
  }

  return Array.from(groups.entries());
}

export function TimetableView({
  plan,
  protectedSleepMinutes,
}: Props) {
  const summary = plan.summary;

  const days = groupSessions(plan.sessions);

  const timezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone;

  const metrics = [
    {
      label: "Available study budget",
      value: formatMinutes(summary.availableStudyMinutes),
      color: "text-indigo-300",
    },
    {
      label: "Scheduled preparation",
      value: formatMinutes(summary.scheduledStudyMinutes),
      color: "text-emerald-300",
    },
    {
      label: "Protected sleep",
      value: formatMinutes(protectedSleepMinutes),
      color: "text-blue-300",
    },
    {
      label: "Scheduled revision",
      value: formatMinutes(summary.scheduledRevisionMinutes),
      color: "text-amber-300",
    },
    {
      label: "Unused study budget",
      value: formatMinutes(summary.unusedStudyMinutes),
      color: "text-slate-300",
    },
    {
      label: "Total sessions",
      value: String(summary.totalSessions),
      color: "text-purple-300",
    },
  ];

  const allocation = [
    {
      label: "Scheduled preparation",
      minutes: summary.scheduledStudyMinutes,
      color: "#6366f1",
    },
    {
      label: "Scheduled buffer",
      minutes: summary.scheduledBufferMinutes,
      color: "#0d9488",
    },
    {
      label: "Unallocated time",
      minutes: summary.unallocatedWindowMinutes,
      color: "#475569",
    },
  ];

  return (
    <div className="space-y-5">

      {/* Summary */}

      <section className={panel}>

        <div className="flex items-center gap-3">
          <CheckCircle2 className="text-emerald-400" />

          <h3 className="text-xl font-semibold">
            Personalized study timetable
          </h3>
        </div>

        <p className="mt-3 text-sm text-slate-400">
          Generated from ranked chapters and the saved
          examination profile.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-3">

          {metrics.map(metric => (
            <article
              key={metric.label}
              className="rounded-xl bg-[#0d1525] p-4"
            >
              <p className="text-xs text-slate-400">
                {metric.label}
              </p>

              <p className={`mt-2 text-2xl font-bold ${metric.color}`}>
                {metric.value}
              </p>
            </article>
          ))}

        </div>

      </section>

      {/* Time allocation */}

      <section className={panel}>

        <h3 className="font-semibold">
          Free-window allocation
        </h3>

        <p className="mt-2 text-sm text-slate-400">
          Total free windows:{" "}
          {formatMinutes(summary.totalWindowMinutes)}
        </p>

        <div className="mt-5 flex h-5 overflow-hidden rounded-full bg-slate-800">

          {allocation.map(item => (
            <div
              key={item.label}
              title={`${item.label}: ${formatMinutes(item.minutes)}`}
              style={{
                backgroundColor: item.color,
                width: `${
                  item.minutes /
                  Math.max(1, summary.totalWindowMinutes) *
                  100
                }%`,
              }}
            />
          ))}

        </div>

        <div className="mt-5 space-y-3">

          {allocation.map(item => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <div className="flex items-center gap-2">

                <span
                  className="h-3 w-3 rounded-sm"
                  style={{ backgroundColor: item.color }}
                />

                <span className="text-slate-300">
                  {item.label}
                </span>

              </div>

              <span className="font-medium">
                {formatMinutes(item.minutes)}
              </span>

            </div>
          ))}

        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          Revision and diagnostics are included in scheduled
          preparation. Unallocated time is not automatically
          classified as study or personal buffer.
        </p>

      </section>

      {/* Blocked topics */}

      {plan.blockedTopics.length > 0 && (
        <section className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5">

          <div className="flex items-center gap-3 text-amber-300">
            <AlertTriangle size={21} />

            <h3 className="font-semibold">
              Blocked topics ({plan.blockedTopics.length})
            </h3>
          </div>

          <div className="mt-4 space-y-3">

            {plan.blockedTopics.map(topic => (
              <article
                key={topic.chapterId}
                className="rounded-xl bg-[#0d1525] p-4"
              >
                <h4 className="font-medium">
                  {topic.title}
                </h4>

                <p className="mt-2 text-xs text-slate-400">
                  {topic.reason}
                </p>
              </article>
            ))}

          </div>

          <p className="mt-4 text-xs text-amber-300">
            Resolve these issues and regenerate the timetable
            before studying the blocked topics.
          </p>

        </section>
      )}

      {/* Daily schedule */}

      <section className={panel}>

        <div className="flex items-center gap-3">
          <CalendarDays className="text-indigo-400" />

          <h3 className="text-lg font-semibold">
            Daily schedule
          </h3>
        </div>

        <p className="mt-3 text-xs text-slate-400">
          Times displayed in your browser timezone: {timezone}.
          Protected commitments are excluded from these
          scheduled sessions.
        </p>

        {days.length === 0 && (
          <p className="mt-5 text-sm text-slate-400">
            No sessions could be scheduled with the current
            inputs.
          </p>
        )}

        <div className="mt-5 space-y-4">

          {days.map(([date, sessions], index) => {
            const preparationMinutes = sessions
              .filter(isPreparation)
              .reduce(
                (sum, session) => sum + session.durationMinutes,
                0
              );

            const bufferMinutes = sessions
              .filter(session => !isPreparation(session))
              .reduce(
                (sum, session) => sum + session.durationMinutes,
                0
              );

            return (
              <details
                key={date}
                open={index === 0}
                className="rounded-xl border border-slate-800 bg-[#0d1525]"
              >

                <summary className="cursor-pointer p-4">

                  <span className="font-semibold text-indigo-300">
                    {date}
                  </span>

                  <span className="mt-2 block text-xs text-slate-400">
                    {sessions.length} sessions |{" "}
                    {formatMinutes(preparationMinutes)} preparation |{" "}
                    {formatMinutes(bufferMinutes)} buffer
                  </span>

                </summary>

                <div className="space-y-3 border-t border-slate-800 p-4">

                  {sessions.map(session => {
                    const style = sessionStyles[session.kind];
                    const Icon = style.icon;

                    return (
                      <article
                        key={session.sessionId}
                        className={`rounded-xl border p-4 ${style.color}`}
                      >

                        <div className="flex flex-wrap items-center gap-2 text-xs">

                          <Clock size={14} />

                          <span>
                            {localTime(session.start)}
                            {" - "}
                            {localTime(session.end)}
                          </span>

                          {localDate(session.start) !==
                            localDate(session.end) && (
                              <span>
                                (ends {localDate(session.end)})
                              </span>
                            )}

                          <span className="ml-auto">
                            {session.durationMinutes} min
                          </span>

                        </div>

                        <div className="mt-3 flex items-start gap-3">

                          <Icon size={19} className="shrink-0" />

                          <div className="min-w-0 flex-1">

                            <p className="break-words font-medium text-slate-100">
                              {session.title}
                            </p>

                            <p className="mt-2 text-xs">
                              {style.label}
                            </p>

                            {session.provisional && (
                              <p className="mt-2 text-xs text-amber-300">
                                Provisional allocation
                              </p>
                            )}

                          </div>

                        </div>

                      </article>
                    );
                  })}

                </div>

              </details>
            );
          })}

        </div>

      </section>

      {/* Unscheduled workload */}

      {plan.unscheduledTasks.length > 0 && (
        <section className={panel}>

          <h3 className="font-semibold text-red-300">
            Unscheduled workload
          </h3>

          <div className="mt-4 space-y-3">

            {plan.unscheduledTasks.map((task, index) => (
              <article
                key={`${task.chapterId}-${index}`}
                className="rounded-xl bg-[#0d1525] p-4"
              >

                <div className="flex flex-wrap justify-between gap-2">

                  <span className="text-sm font-medium">
                    {task.title}
                  </span>

                  <span className="text-sm text-red-300">
                    {formatMinutes(task.remainingMinutes)}
                  </span>

                </div>

                <p className="mt-2 text-xs text-slate-400">
                  {task.reason}
                </p>

              </article>
            ))}

          </div>

        </section>
      )}

      {/* Warnings and assumptions */}

      <section className={panel}>

        <h3 className="font-semibold">
          Planning warnings and assumptions
        </h3>

        {plan.warnings.length === 0 ? (
          <p className="mt-4 text-sm text-emerald-300">
            No additional planning warnings.
          </p>
        ) : (
          <div className="mt-4 space-y-3">

            {plan.warnings.map((warning, index) => (
              <div
                key={index}
                className="flex items-start gap-2 text-sm text-amber-300"
              >
                <AlertTriangle size={16} className="shrink-0" />
                <span>{warning}</span>
              </div>
            ))}

          </div>
        )}

        <details className="mt-5">

          <summary className="cursor-pointer text-sm text-indigo-300">
            View planning assumptions
          </summary>

          <div className="mt-3 space-y-2">

            {plan.assumptions.map((assumption, index) => (
              <p
                key={index}
                className="text-xs leading-relaxed text-slate-400"
              >
                {assumption}
              </p>
            ))}

          </div>

        </details>

      </section>

    </div>
  );
}
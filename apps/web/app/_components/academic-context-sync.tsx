
"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Brain,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
ChevronDown,
ChevronUp,
} from "lucide-react";

import {
  buildAcademicContext,
  buildAcademicContextMessage,
} from "@/lib/agent-integration/academic-context";

type ContextPreview = ReturnType<
  typeof buildAcademicContext
>;

interface Props {
  disabled: boolean;

  onSubmit: (
    message: string
  ) => Promise<void>;
}

export function AcademicContextSync({
  disabled,
  onSubmit,
}: Props) {
  const [preview, setPreview] =
    useState<ContextPreview | null>(null);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [submittedAt, setSubmittedAt] =
    useState<string | null>(null);

  const lock = useRef(false);
  const [collapsed, setCollapsed] = useState(false);

  function refresh() {
    setError("");

    try {
      setPreview(buildAcademicContext());
    } catch (failure) {
      setPreview(null);

      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to prepare academic context."
      );
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function synchronize() {
    if (
      disabled ||
      busy ||
      lock.current
    ) {
      return;
    }

    lock.current = true;

    setBusy(true);
    setError("");
    setSubmittedAt(null);

    try {
      const latest = buildAcademicContext();

      setPreview(latest);

      await onSubmit(
        buildAcademicContextMessage(
          latest.serialized
        )
      );

      setSubmittedAt(
  new Date().toISOString()
);

setCollapsed(true);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Academic context submission failed."
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const context = preview?.context;
  if (collapsed) {
  return (
    <section className="mb-3 rounded-xl border border-violet-500/20 bg-background p-3">
      <div className="flex items-center justify-between gap-3">

        <div className="flex min-w-0 items-center gap-2">
          <Brain
            size={18}
            className="shrink-0 text-violet-400"
          />

          <div className="min-w-0">
            <p className="text-sm font-semibold">
              Academic context
            </p>

            <p className="truncate text-xs text-muted-foreground">
              {submittedAt
                ? "Context submitted — expand to review"
                : "Expand to review and synchronize"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Expand academic context"
          aria-expanded={false}
          className="rounded-lg p-2 text-violet-400 hover:bg-violet-500/10"
        >
          <ChevronDown size={18} />
        </button>

      </div>
    </section>
  );
}

  return (
    <section className="mb-3 rounded-xl border border-violet-500/20 bg-violet-500/5 p-3">

      <div className="flex items-center justify-between gap-3">

        <div className="flex items-center gap-2">

          <Brain
            size={18}
            className="text-violet-400"
          />

          <h3 className="text-sm font-semibold">
            Academic context
          </h3>

        </div>

        <button
          type="button"
          disabled={busy || disabled}
          onClick={refresh}
          aria-label="Refresh academic context preview"
          className="rounded-lg p-2 text-slate-400 hover:bg-violet-500/10 disabled:opacity-40"
        >
          <RefreshCw size={15} />
        </button>
        <button
  type="button"
  onClick={() => setCollapsed(true)}
  aria-label="Collapse academic context"
  aria-expanded={true}
  className="ml-auto rounded-lg p-2 text-violet-400 hover:bg-violet-500/10"
>
  <ChevronUp size={18} />
</button>

      </div>

      {context && (
        <>

          <p className="mt-2 text-xs text-muted-foreground">
            {context.student.name}
            {" · "}
            {context.student.subject}
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">

            {[
              {
                label: "Chapters",
                value: context.chapters.length,
              },
              {
                label: "Assessments",
                value:
                  context.assessments
                    .totalSavedAssessments,
              },
              {
                label: "Study budget",
                value:
                  `${Math.floor(
                    context.time
                      .currentStudyBudgetMinutes / 60
                  )}h ${
                    context.time
                      .currentStudyBudgetMinutes % 60
                  }m`,
              },
              {
                label: "Timetable",
                value: context.timetable
                  ? `V${context.timetable.version}`
                  : "None",
              },
            ].map(item => (
              <div
                key={item.label}
                className="rounded-lg bg-background/60 p-2"
              >

                <p className="text-muted-foreground">
                  {item.label}
                </p>

                <p className="mt-1 font-semibold">
                  {item.value}
                </p>

              </div>
            ))}

          </div>

          <details className="mt-3 text-xs">

            <summary className="cursor-pointer text-violet-400">
              Review data before sending
              {" · "}
              {(preview.bytes / 1024).toFixed(1)}
              {" KB"}
            </summary>

            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-background p-3 text-[11px]">
              {preview.serialized}
            </pre>

          </details>

          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            Synchronization sends your current saved
            academic profile, assessments and timetable
            to the configured AI model. Original files
            are not included.
          </p>

          <button
            type="button"
            disabled={disabled || busy}
            onClick={synchronize}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
          >

            <RefreshCw
              size={14}
              className={busy ? "animate-spin" : ""}
            />

            {busy
              ? "Submitting academic context..."
              : "Sync academic context"}

          </button>

        </>
      )}

      {submittedAt && (
        <div className="mt-3 flex items-start gap-2 text-xs text-emerald-400">

          <CheckCircle2
            size={15}
            className="shrink-0"
          />

          <p>
            Context submission returned successfully.
            Check the tutor response for confirmation.
          </p>

        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 text-xs text-amber-400"
        >

          <AlertTriangle
            size={15}
            className="shrink-0"
          />

          <p>{error}</p>

        </div>
      )}

    </section>
  );
}

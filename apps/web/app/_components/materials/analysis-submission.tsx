
"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Brain,
  Loader2,
  AlertTriangle,
  FileText,
  Send,
  X,
} from "lucide-react";

import type {
  MessagePart,
} from "eve/client";

import {
  buildAnalysisRequest,
  type AnalysisRequest,
} from "@/lib/agent-integration/analysis-request";

import {
  getPendingAnalysis,
  clearPendingAnalysis,
  type PendingAnalysis,
} from "@/lib/agent-integration/analysis-session";

interface AnalysisSubmissionProps {
  disabled: boolean;

  onSubmit: (
    parts: MessagePart[],
  ) => Promise<void>;
}

export function AnalysisSubmission({
  disabled,
  onSubmit,
}: AnalysisSubmissionProps) {
  const [pending, setPending] =
    useState<PendingAnalysis | null>(null);

  const [request, setRequest] =
    useState<AnalysisRequest | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const submissionLock = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function loadRequest() {
      try {
        const staged =
          getPendingAnalysis();

        if (cancelled) return;

        setPending(staged);

        if (!staged) return;

        const prepared =
          await buildAnalysisRequest(
            staged.documentIds,
          );

        if (cancelled) return;

        setRequest(prepared);
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to restore analysis request.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadRequest();

    return () => {
      cancelled = true;
    };
  }, []);

  function discardRequest() {
    if (submissionLock.current) return;

    clearPendingAnalysis(
      pending?.requestId,
    );

    setPending(null);
    setRequest(null);
    setError(null);
  }

  async function submitAnalysis() {
    if (
      !request ||
      !pending ||
      disabled ||
      submissionLock.current
    ) {
      return;
    }

    submissionLock.current = true;

    setSubmitting(true);
    setError(null);

    try {
      await onSubmit(request.parts);

      clearPendingAnalysis(
        pending.requestId,
      );

      setPending(null);
      setRequest(null);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to submit academic analysis.",
      );
    } finally {
      submissionLock.current = false;

      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-3 text-xs text-slate-400">
        <Loader2
          size={15}
          className="animate-spin"
        />
        Checking pending analysis...
      </div>
    );
  }

  if (!pending && !error) {
    return null;
  }

  return (
    <section className="mb-4 space-y-4 rounded-xl border border-indigo-500/30 bg-[#111b2e] p-4 text-slate-100">

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Brain
            size={20}
            className="text-indigo-400"
          />

          <h3 className="text-sm font-semibold">
            Pending academic analysis
          </h3>
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={discardRequest}
          aria-label="Discard pending analysis"
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 disabled:opacity-40"
        >
          <X size={17} />
        </button>
      </div>

      {request && (
        <>
          <p className="text-xs text-slate-400">
            {request.profile.studentName}
            {" · "}
            {request.profile.subject}
          </p>

          <div className="max-h-36 space-y-2 overflow-y-auto">
            {request.documents.map(
              (document) => (
                <div
                  key={document.documentId}
                  className="flex items-center gap-2 rounded-lg bg-[#0d1525] p-3"
                >
                  <FileText
                    size={17}
                    className="shrink-0 text-indigo-400"
                  />

                  <div className="min-w-0">
                    <p className="break-all text-xs font-medium">
                      {document.fileName}
                    </p>

                    <p className="mt-1 text-[11px] text-slate-400">
                      {document.category}
                    </p>
                  </div>
                </div>
              ),
            )}
          </div>

          <p className="text-xs text-slate-400">
            {request.documents.length} documents
            {" · "}
            {(request.totalBytes / 1024).toFixed(1)} KB
            {" · "}
            {request.parts.length} message parts
          </p>

          {request.warnings.length > 0 && (
            <div className="space-y-1 rounded-lg bg-amber-500/10 p-3">
              {request.warnings.map(
                (warning, index) => (
                  <p
                    key={index}
                    className="text-xs text-amber-300"
                  >
                    {warning}
                  </p>
                ),
              )}
            </div>
          )}

          <p className="text-xs leading-relaxed text-slate-400">
            Submitting sends the selected original
            documents and examination profile to
            the Eve agent. The configured AI
            provider may process this information.
          </p>

          <button
            type="button"
            disabled={
              disabled || submitting
            }
            onClick={() =>
              void submitAnalysis()
            }
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 p-3 text-sm font-semibold hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? (
              <Loader2
                size={17}
                className="animate-spin"
              />
            ) : (
              <Send size={17} />
            )}

            {submitting
              ? "Submitting analysis..."
              : "Submit academic analysis"}
          </button>
        </>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-rose-500/10 p-3"
        >
          <AlertTriangle
            size={17}
            className="shrink-0 text-rose-400"
          />

          <div className="space-y-1">
            <p className="text-xs text-rose-300">
              {error}
            </p>

            <p className="text-xs text-slate-400">
              Your original documents remain in
              browser storage. Check the conversation
              before retrying a failed submission.
            </p>
          </div>
        </div>
      )}

    </section>
  );
}

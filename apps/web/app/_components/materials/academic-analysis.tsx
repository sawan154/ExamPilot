
"use client";

import { useState } from "react";

import {
  Brain,
  FileText,
  Image as ImageIcon,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Package,
  ShieldCheck,
} from "lucide-react";

import {
  stageAnalysis,
  getAgentSessionUrl,
} from "@/lib/agent-integration/analysis-session";

import type {
  MaterialRecord,
} from "@/lib/materials/material-types";

import {
  buildAnalysisRequest,
  MAX_ANALYSIS_FILES,
  MAX_ANALYSIS_BYTES,
  type AnalysisRequest,
} from "@/lib/agent-integration/analysis-request";

interface AcademicAnalysisProps {
  records: MaterialRecord[];
  disabled?: boolean;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function AcademicAnalysis({
  records,
  disabled = false,
}: AcademicAnalysisProps) {
  const [selectedIds, setSelectedIds] =
    useState<string[]>([]);

  const [preparing, setPreparing] =
    useState(false);

  const [request, setRequest] =
    useState<AnalysisRequest | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const selectedRecords = records.filter(
    (record) =>
      selectedIds.includes(
        record.inspection.document.documentId,
      ),
  );

  const selectedCount =
    selectedRecords.length;

  const selectedBytes =
    selectedRecords.reduce(
      (sum, record) =>
        sum +
        (record.inspection.kind === "pdf"
          ? record.inspection.document.sizeBytes
          : record.inspection.document.originalSizeBytes),
      0,
    );

  const exceedsFileLimit =
    selectedCount > MAX_ANALYSIS_FILES;

  const exceedsSizeLimit =
    selectedBytes > MAX_ANALYSIS_BYTES;

  const controlsDisabled =
    disabled || preparing;

  const allSelected =
    records.length > 0 &&
    selectedCount === records.length;

  function resetRequest() {
    setRequest(null);
    setError(null);
  }

  function toggleDocument(id: string) {
    resetRequest();

    setSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter(
            (item) => item !== id,
          )
        : [...previous, id],
    );
  }

  function toggleAll() {
    resetRequest();

    setSelectedIds(
      allSelected
        ? []
        : records.map(
            (record) =>
              record.inspection.document.documentId,
          ),
    );
  }

  async function prepareAnalysis() {
    if (
      controlsDisabled ||
      selectedCount === 0 ||
      exceedsFileLimit ||
      exceedsSizeLimit
    ) {
      return;
    }

    setPreparing(true);
    setError(null);
    setRequest(null);

    try {
      const result =
        await buildAnalysisRequest(
          selectedRecords.map(
            (record) =>
              record.inspection.document.documentId,
          ),
        );

      setRequest(result);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to prepare analysis request.",
      );
    } finally {
      setPreparing(false);
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-800 bg-[#111b2e] p-5">

      {/* Heading */}

      <div className="flex items-center gap-3">
        <Brain className="text-indigo-400" />

        <div>
          <h3 className="text-lg font-semibold">
            Academic analysis
          </h3>

          <p className="mt-1 text-xs text-slate-400">
            Select materials for source-grounded AI analysis.
          </p>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-slate-400">
        ExamPilot will use your selected original documents,
        examination profile and local inspection reports
        to prepare an academic analysis request.
      </p>

      {/* Empty inventory */}

      {records.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">
          Upload study materials before preparing
          an academic analysis.
        </div>
      )}

      {/* Selection controls */}

      {records.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold">
              Select documents
            </h4>

            <button
              type="button"
              disabled={controlsDisabled}
              onClick={toggleAll}
              className="rounded-lg bg-slate-800 px-3 py-2 text-xs text-indigo-300 hover:bg-slate-700 disabled:opacity-50"
            >
              {allSelected
                ? "Deselect all"
                : "Select all"}
            </button>
          </div>

          <div className="max-h-96 space-y-3 overflow-y-auto">

            {records.map((record) => {
              const inspection =
                record.inspection;

              const document =
                inspection.document;

              const id =
                document.documentId;

              const checked =
                selectedIds.includes(id);

              const size =
                inspection.kind === "pdf"
                  ? inspection.document.sizeBytes
                  : inspection.document.originalSizeBytes;

              const warning =
                inspection.kind === "pdf"
                  ? inspection.document.visualReviewPages.length > 0 ||
                    !inspection.document.fullyProcessed ||
                    inspection.document.warnings.length > 0
                  : inspection.document.quality.flags.length > 0;

              return (
                <label
                  key={id}
                  className={
                    "flex cursor-pointer items-center gap-4 rounded-xl border p-4 transition-colors " +
                    (checked
                      ? "border-indigo-500/60 bg-indigo-500/10"
                      : "border-slate-800 bg-[#0d1525]")
                  }
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={controlsDisabled}
                    onChange={() =>
                      toggleDocument(id)
                    }
                    className="h-4 w-4 shrink-0 accent-indigo-500"
                  />

                  {inspection.kind === "pdf" ? (
                    <FileText
                      size={25}
                      className="shrink-0 text-sky-400"
                    />
                  ) : (
                    <ImageIcon
                      size={25}
                      className="shrink-0 text-indigo-400"
                    />
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="break-all text-sm font-semibold">
                      {document.fileName}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {record.category}
                      {" · "}
                      {formatBytes(size)}
                    </p>

                    {warning && (
                      <p className="mt-2 flex items-center gap-1 text-xs text-amber-400">
                        <AlertTriangle size={13} />
                        Review recommended
                      </p>
                    )}
                  </div>
                </label>
              );
            })}

          </div>
        </>
      )}

      {/* Selection summary */}

      <div className="grid gap-3 sm:grid-cols-2">

        <div className="rounded-xl bg-[#0d1525] p-4">
          <p className="text-xs text-slate-400">
            Selected documents
          </p>

          <p className="mt-2 text-xl font-bold">
            {selectedCount} / {MAX_ANALYSIS_FILES}
          </p>
        </div>

        <div className="rounded-xl bg-[#0d1525] p-4">
          <p className="text-xs text-slate-400">
            Combined original file size
          </p>

          <p className="mt-2 text-xl font-bold">
            {formatBytes(selectedBytes)}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Maximum 3 MiB per request
          </p>
        </div>

      </div>

      {/* Batch restrictions */}

      {exceedsFileLimit && (
        <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">
          Select at most {MAX_ANALYSIS_FILES} documents
          per analysis request.
        </p>
      )}

      {exceedsSizeLimit && (
        <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">
          Selected documents exceed the 3 MiB limit.
          Select fewer or smaller documents.
        </p>
      )}

      {/* Privacy information */}

      <div className="flex items-start gap-3 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4">
        <ShieldCheck
          size={20}
          className="shrink-0 text-indigo-400"
        />

        <div>
          <p className="text-sm font-semibold">
            Student context and original attachments
          </p>

          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            The prepared request includes your saved examination
            profile and selected original files. Preparing a
            request does not send data to the AI provider.
            Actual submission will be enabled separately.
          </p>
        </div>
      </div>

      {/* Prepare request */}

      <button
        type="button"
        disabled={
          controlsDisabled ||
          selectedCount === 0 ||
          exceedsFileLimit ||
          exceedsSizeLimit
        }
        onClick={() =>
          void prepareAnalysis()
        }
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-4 text-sm font-semibold hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {preparing ? (
          <Loader2
            size={19}
            className="animate-spin"
          />
        ) : (
          <Package size={19} />
        )}

        {preparing
          ? "Preparing analysis request..."
          : "Prepare academic analysis"}
      </button>

      {/* Error state */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 p-4"
        >
          <AlertTriangle
            size={20}
            className="shrink-0 text-rose-400"
          />

          <p className="text-sm text-rose-300">
            {error}
          </p>
        </div>
      )}

      {/* Prepared request summary */}

      {request && (
        <div
          aria-live="polite"
          className="space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-5"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              size={22}
              className="text-emerald-400"
            />

            <h4 className="font-semibold text-emerald-300">
              Analysis request prepared
            </h4>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">

            {[
              ["Student", request.profile.studentName],
              ["Subject", request.profile.subject],
              ["Documents", request.documents.length],
              ["Original file size", formatBytes(request.totalBytes)],
              ["Message parts", request.parts.length],
              ["AI requests made", 0],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg bg-[#0d1525] p-3"
              >
                <p className="text-xs text-slate-400">
                  {label}
                </p>

                <p className="mt-1 break-words text-sm font-semibold">
                  {value}
                </p>
              </div>
            ))}

          </div>

          <div className="space-y-2">
            <h5 className="text-sm font-semibold">
              Prepared attachments
            </h5>

            {request.documents.map(
              (document) => (
                <div
                  key={document.documentId}
                  className="rounded-lg bg-[#0d1525] p-3"
                >
                  <p className="break-all text-sm">
                    {document.fileName}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {document.category}
                    {" · "}
                    {document.mediaType}
                  </p>

                  <p className="mt-2 break-all font-mono text-[10px] text-slate-500">
                    {document.documentId}
                  </p>
                </div>
              ),
            )}
          </div>

          {request.warnings.length > 0 && (
            <div className="space-y-2 rounded-lg bg-amber-500/10 p-4">
              <h5 className="text-sm font-semibold text-amber-300">
                Preparation warnings
              </h5>

              {request.warnings.map(
                (warning, index) => (
                  <p
                    key={index}
                    className="text-xs leading-relaxed text-amber-200"
                  >
                    {warning}
                  </p>
                ),
              )}
            </div>
          )}

          <details className="rounded-lg border border-slate-700 bg-[#0d1525] p-4">
            <summary className="cursor-pointer text-sm">
              Inspect request manifest
            </summary>

            <pre className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap break-words text-xs text-slate-400">
              {JSON.stringify(
                {
                  requestId: request.requestId,
                  createdAt: request.createdAt,
                  documents: request.documents,
                  metadata: request.metadata,
                },
                null,
                2,
              )}
            </pre>
          </details>

          <p className="break-all text-xs text-slate-500">
            Request ID: {request.requestId}
          </p>

          <p className="text-xs leading-relaxed text-amber-300">
  Request prepared locally. Not submitted to Eve.
  Academic analysis and evidence registration
  have not started.
</p>

<button
  type="button"
  onClick={() => {
    try {
      stageAnalysis({
        requestId: request.requestId,

        documentIds: request.documents.map(
          (document) => document.documentId,
        ),

        createdAt: request.createdAt,
      });

      window.location.assign(
        getAgentSessionUrl(),
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to open AI Tutor.",
      );
    }
  }}
  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-4 text-sm font-semibold hover:bg-indigo-500"
>
  <Brain size={19} />
  Continue to AI Tutor
</button>
        </div>
      )}

    </section>
  );
}

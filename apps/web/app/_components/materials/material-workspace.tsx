
"use client";

import { materialOwner } from "@/lib/materials/cloud-materials";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import { AcademicAnalysis } from "./academic-analysis";

import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  Files,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Brain,
  Zap,
  FolderOpen,
  X,
  Database,
} from "lucide-react";

import {
  materialCategories,
  type MaterialCategory,
  type MaterialInspection,
  type MaterialRecord,
} from "@/lib/materials/material-types";

import {
  materialReports,
  getOriginalMaterial,
  inspectAndSave,
  deleteStoredMaterial,
  updateStoredCategory,
} from "@/lib/materials/material-storage";

const panel =
  "rounded-2xl border border-slate-800 " +
  "bg-[#111b2e] p-5";

const MAX_FILES_PER_BATCH = 30;
const MAX_INVENTORY_SIZE = 50;

function formatBytes(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function humanize(value: string) {
  return value.replace(/_/g, " ");
}

function hasQualityWarning(
  inspection: MaterialInspection,
) {
  if (inspection.kind === "pdf") {
    return (
      inspection.document.visualReviewPages.length > 0 ||
      inspection.document.warnings.length > 0 ||
      !inspection.document.fullyProcessed
    );
  }

  return inspection.document.quality.flags.length > 0;
}

export function MaterialWorkspace() {
  const privateMode = Boolean(materialOwner());
  const [records, setRecords] =
    useState<MaterialRecord[]>([]);

  const [category, setCategory] =
    useState<MaterialCategory>("Student notes");

  const [processing, setProcessing] =
    useState(false);

  const [dragging, setDragging] =
    useState(false);

  const [progress, setProgress] = useState({
    completed: 0,
    total: 0,
    currentFile: "",
  });

  const [messages, setMessages] =
    useState<string[]>([]);

  const [expanded, setExpanded] =
    useState<string[]>([]);

  const [storageReady, setStorageReady] =
    useState(false);

  const [storageError, setStorageError] =
    useState<string | null>(null);

  const [storageBusy, setStorageBusy] =
    useState(false);

  const inputRef =
    useRef<HTMLInputElement>(null);

  const busyRef = useRef(false);

  const storageBusyRef = useRef(false);

  const controlsDisabled =
    processing ||
    storageBusy ||
    !storageReady;

  // Restore saved documents from the active inventory.

  useEffect(() => {
    let active = true;

    async function restoreMaterials() {
      try {
        const saved =
          await materialReports();

        if (!active) return;

        setRecords(
          saved.map((record) => ({
            inspection: record.inspection,
            category: record.category,
            addedAt: record.addedAt,
          })),
        );

        setStorageReady(true);

      } catch (cause) {
        if (!active) return;

        setStorageError(
          cause instanceof Error
            ? cause.message
            : "Unable to restore materials.",
        );
      }
    }

    void restoreMaterials();

    return () => {
      active = false;
    };
  }, []);

  // Inspect and persist uploaded documents.

  async function inspectFiles(files: File[]) {
    if (
      !storageReady ||
      storageBusyRef.current ||
      busyRef.current ||
      files.length === 0
    ) {
      return;
    }

    if (files.length > MAX_FILES_PER_BATCH) {
      setMessages([
        `Select at most ${MAX_FILES_PER_BATCH} files per batch.`,
      ]);

      if (inputRef.current) {
        inputRef.current.value = "";
      }

      return;
    }

    busyRef.current = true;

    setProcessing(true);
    setMessages([]);

    const knownIds = new Set(
      records.map(
        (record) =>
          record.inspection.document.documentId,
      ),
    );

    let inventorySize = records.length;

    setProgress({
      completed: 0,
      total: files.length,
      currentFile: "",
    });

    try {
      for (
        let index = 0;
        index < files.length;
        index++
      ) {
        const file = files[index];

        setProgress({
          completed: index,
          total: files.length,
          currentFile: file.name,
        });

        try {
          if (
            inventorySize >= MAX_INVENTORY_SIZE
          ) {
            throw new Error(
              "Document inventory limit reached.",
            );
          }

          const extension =
            file.name
              .split(".")
              .pop()
              ?.toLowerCase() ?? "";

          if (
            ![
              "pdf",
              "jpg",
              "jpeg",
              "png",
              "webp",
            ].includes(extension)
          ) {
            throw new Error(
              "Unsupported file format.",
            );
          }

          const maximumSize =
            extension === "pdf"
              ? 20 * 1024 * 1024
              : 15 * 1024 * 1024;

          if (file.size === 0) {
            throw new Error(
              "Empty file.",
            );
          }

          if (file.size > maximumSize) {
            throw new Error(
              "File exceeds the permitted size.",
            );
          }

          const record = await inspectAndSave(file, category, knownIds);
          const documentId = record.inspection.document.documentId;

          knownIds.add(documentId);

          inventorySize++;

          setRecords((previous) => [
            ...previous,
            record,
          ]);

        } catch (cause) {
          setMessages((previous) => [
            ...previous,
            `${file.name}: ${
              cause instanceof Error
                ? cause.message
                : "Inspection failed."
            }`,
          ]);

        } finally {
          setProgress({
            completed: index + 1,
            total: files.length,
            currentFile: file.name,
          });
        }
      }

    } finally {
      busyRef.current = false;

      setProcessing(false);

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  // Delete a document from the active inventory.

  async function removeMaterial(
    documentId: string,
  ) {
    if (
      busyRef.current ||
      storageBusyRef.current ||
      !storageReady
    ) {
      return;
    }

    storageBusyRef.current = true;

    setStorageBusy(true);

    try {
      if (privateMode && !window.confirm("Delete this material from your account on all devices?")) return;
      await deleteStoredMaterial(
        documentId,
      );

      setRecords((previous) =>
        previous.filter(
          (record) =>
            record.inspection.document.documentId !==
            documentId,
        ),
      );

      setExpanded((previous) =>
        previous.filter(
          (id) => id !== documentId,
        ),
      );

    } catch (cause) {
      setMessages((previous) => [
        ...previous,
        cause instanceof Error
          ? cause.message
          : "Unable to remove document.",
      ]);

    } finally {
      storageBusyRef.current = false;

      setStorageBusy(false);
    }
  }

  // Persist material category changes.

  async function changeCategory(
    documentId: string,
    nextCategory: MaterialCategory,
  ) {
    if (
      busyRef.current ||
      storageBusyRef.current ||
      !storageReady
    ) {
      return;
    }

    storageBusyRef.current = true;

    setStorageBusy(true);

    try {
      await updateStoredCategory(
        documentId,
        nextCategory,
      );

      setRecords((previous) =>
        previous.map((record) =>
          record.inspection.document.documentId ===
          documentId
            ? {
                ...record,
                category: nextCategory,
              }
            : record,
        ),
      );

    } catch (cause) {
      setMessages((previous) => [
        ...previous,
        cause instanceof Error
          ? cause.message
          : "Unable to update category.",
      ]);

    } finally {
      storageBusyRef.current = false;

      setStorageBusy(false);
    }
  }

  function toggleExpanded(
    documentId: string,
  ) {
    setExpanded((previous) =>
      previous.includes(documentId)
        ? previous.filter(
            (id) => id !== documentId,
          )
        : [...previous, documentId],
    );
  }

  // Dashboard statistics.

  const pdfPages = records.reduce(
    (sum, record) =>
      sum +
      (record.inspection.kind === "pdf"
        ? record.inspection.document
            .processedPageCount
        : 0),
    0,
  );

  const warningCount = records.filter(
    (record) =>
      hasQualityWarning(record.inspection),
  ).length;

  const metrics = [
    {
      label: "Documents inspected",
      value: records.length,
      icon: Files,
      color: "text-indigo-400",
    },
    {
      label: "PDF pages processed",
      value: pdfPages,
      icon: FileText,
      color: "text-sky-400",
    },
    {
      label: "Documents with warnings",
      value: warningCount,
      icon: AlertTriangle,
      color: "text-amber-400",
    },
    {
      label: "AI requests for inspection",
      value: 0,
      icon: Zap,
      color: "text-emerald-400",
    },
  ];

  // Storage initialization failure.

  if (storageError) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6">

        <h3 className="font-semibold text-rose-300">
          Material storage unavailable
        </h3>

        <p className="mt-3 text-sm text-slate-300">
          {storageError}
        </p>

        <button
          type="button"
          onClick={() =>
            window.location.reload()
          }
          className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-sm"
        >
          Retry
        </button>

      </div>
    );
  }

  // Storage loading indicator.

  if (!storageReady) {
    return (
      <div className={panel}>

        <div className="flex items-center gap-3">

          <Loader2
            size={24}
            className="animate-spin text-indigo-400"
          />

          <p className="text-sm text-slate-400">
            Restoring saved materials...
          </p>

        </div>

      </div>
    );
  }

  // Main workspace.

  return (
    <div className="space-y-6">

      {/* Workspace heading */}

      <section>

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>

            <h3 className="text-2xl font-bold">
              Material Intelligence
            </h3>

            <p className="mt-2 text-sm text-slate-400">
              Upload, inspect and organize your
              examination resources.
            </p>

          </div>

          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">

            <Database size={15} />

            {privateMode ? "Private cloud storage" : "Guest browser storage"}

          </div>

        </div>

      </section>

      {/* Statistics */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <article
              key={metric.label}
              className={panel}
            >

              <Icon
                size={23}
                className={metric.color}
              />

              <p className="mt-4 text-sm text-slate-400">
                {metric.label}
              </p>

              <p className="mt-2 text-3xl font-bold">
                {metric.value}
              </p>

            </article>
          );
        })}

      </div>

      {/* Upload section */}

      <section className={panel}>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

          <h3 className="text-lg font-semibold">
            Upload study materials
          </h3>

          <label className="flex items-center gap-3 text-sm text-slate-400">

            Material type

            <select
              disabled={controlsDisabled}
              value={category}
              onChange={(event) =>
                setCategory(
                  event.target.value as MaterialCategory,
                )
              }
              className="rounded-lg border border-slate-700 bg-[#0d1525] px-3 py-2 text-slate-200 disabled:opacity-50"
            >

              {materialCategories.map((item) => (
                <option
                  key={item}
                  value={item}
                >
                  {item}
                </option>
              ))}

            </select>

          </label>

        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          disabled={controlsDisabled}
          className="hidden"
          onChange={(event) =>
            void inspectFiles(
              Array.from(
                event.target.files ?? [],
              ),
            )
          }
        />

        <div
          onDragOver={(event) => {
            event.preventDefault();

            if (!controlsDisabled) {
              setDragging(true);
            }
          }}
          onDragLeave={() =>
            setDragging(false)
          }
          onDrop={(event) => {
            event.preventDefault();

            setDragging(false);

            if (controlsDisabled) {
              return;
            }

            void inspectFiles(
              Array.from(
                event.dataTransfer.files,
              ),
            );
          }}
          className={
            "flex flex-col items-center rounded-2xl " +
            "border-2 border-dashed p-8 text-center " +
            (dragging
              ? "border-indigo-400 bg-indigo-500/10"
              : "border-slate-700 bg-[#0d1525]")
          }
        >

          {processing ? (
            <Loader2
              size={40}
              className="animate-spin text-indigo-400"
            />
          ) : (
            <UploadCloud
              size={40}
              className="text-indigo-400"
            />
          )}

          <h4 className="mt-4 font-semibold">

            {processing
              ? "Inspecting your materials..."
              : "Drag and drop study materials"}

          </h4>

          <p className="mt-2 text-sm text-slate-400">
            PDF, JPEG, PNG and WebP
          </p>

          <button
            type="button"
            disabled={controlsDisabled}
            onClick={() =>
              inputRef.current?.click()
            }
            className="mt-5 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-50"
          >
            Browse files
          </button>

          <p className="mt-4 text-xs text-slate-500">
            PDF up to 20 MiB. Images up to 15 MiB.
            Maximum 30 files per batch.
          </p>

          <p className="mt-2 text-xs text-emerald-400">
            Local inspection - no AI credits required
          </p>

        </div>

        {/* Upload progress */}

        {processing && (
          <div
            className="mt-5 space-y-3"
            aria-live="polite"
          >

            <div className="flex justify-between gap-3 text-sm">

              <span className="break-all text-slate-400">
                {progress.currentFile}
              </span>

              <span className="shrink-0">
                {progress.completed} / {progress.total}
              </span>

            </div>

            <div className="h-2 overflow-hidden rounded-full bg-slate-800">

              <div
                className="h-full rounded-full bg-indigo-500 transition-all"
                style={{
                  width: `${
                    progress.total > 0
                      ? progress.completed /
                        progress.total * 100
                      : 0
                  }%`,
                }}
              />

            </div>

          </div>
        )}

        {storageBusy && (
          <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">

            <Loader2
              size={15}
              className="animate-spin"
            />

            Updating saved materials...

          </div>
        )}

      </section>

      {/* Upload and storage notices */}

      {messages.length > 0 && (
        <section
          className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4"
          aria-live="polite"
        >

          <div className="flex items-center justify-between">

            <h4 className="font-semibold text-amber-300">
              Material notices
            </h4>

            <button
              type="button"
              aria-label="Dismiss material notices"
              onClick={() =>
                setMessages([])
              }
            >
              <X size={18} />
            </button>

          </div>

          <div className="mt-3 space-y-2">

            {messages.map((message, index) => (
              <p
                key={index}
                className="break-words text-sm text-amber-200"
              >
                {message}
              </p>
            ))}

          </div>

        </section>
      )}

      {/* Document inventory */}

      <section className={panel}>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-3">

            <FolderOpen
              className="text-indigo-400"
            />

            <h3 className="text-lg font-semibold">
              Document inventory
            </h3>

          </div>

          <span className="text-xs text-slate-400">
            {records.length} / {MAX_INVENTORY_SIZE} documents
          </span>

        </div>

        {records.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center">

            <Files
              size={32}
              className="mx-auto text-slate-500"
            />

            <p className="mt-4 text-sm text-slate-400">
              No materials inspected yet.
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Upload your syllabus, previous papers
              and handwritten notes to begin.
            </p>

          </div>
        )}

        <div className="space-y-4">

          {records.map((record) => {
            const inspection =
              record.inspection;

            const document =
              inspection.document;

            const id =
              document.documentId;

            const isExpanded =
              expanded.includes(id);

            const warning =
              hasQualityWarning(inspection);

            return (
              <article
                key={id}
                className="overflow-hidden rounded-xl border border-slate-800 bg-[#0d1525]"
              >

                <div className="flex flex-wrap items-center gap-4 p-4">

                  {inspection.kind === "pdf" ? (
                    <FileText
                      size={30}
                      className="text-sky-400"
                    />
                  ) : (
                    <ImageIcon
                      size={30}
                      className="text-indigo-400"
                    />
                  )}

                  <div className="min-w-0 flex-1">

                    <h4 className="break-all text-sm font-semibold">
                      {document.fileName}
                    </h4>

                    <p className="mt-1 text-xs text-slate-400">

                      {inspection.kind === "pdf"
                        ? `${inspection.document.totalPages} pages - ${formatBytes(inspection.document.sizeBytes)}`
                        : `${inspection.document.width} x ${inspection.document.height} - ${formatBytes(inspection.document.originalSizeBytes)}`}

                    </p>

                    <div
                      className={
                        "mt-2 flex items-center gap-2 text-xs " +
                        (warning
                          ? "text-amber-400"
                          : "text-emerald-400")
                      }
                    >

                      {warning ? (
                        <AlertTriangle size={14} />
                      ) : (
                        <CheckCircle2 size={14} />
                      )}

                      {warning
                        ? "Review recommended"
                        : "Inspection completed"}

                    </div>

                    <div className="mt-2 flex items-center gap-1 text-xs text-slate-500">

                      <Database size={12} />

                      {privateMode ? "Saved to your account" : "Saved in browser"}
                      <button type="button" disabled={controlsDisabled}
                        className="ml-2 text-indigo-300 underline"
                        onClick={async () => {
                          try {
                            const file = await getOriginalMaterial(id);
                            if (!file) throw Error("Missing file");
                            const link = window.document.createElement("a");
                            link.href = URL.createObjectURL(file);
                            link.download = file.name;
                            link.click();
                            setTimeout(() => URL.revokeObjectURL(link.href), 30000);
                          } catch {
                            setMessages(previous => [...previous, "Download failed. Refresh Materials and retry."]);
                          }
                        }}>Download</button>

                    </div>

                  </div>

                  <button
                    type="button"
                    aria-label="Toggle inspection report"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      toggleExpanded(id)
                    }
                    className="rounded-lg bg-slate-800 p-2"
                  >

                    {isExpanded ? (
                      <ChevronUp size={18} />
                    ) : (
                      <ChevronDown size={18} />
                    )}

                  </button>

                  <button
                    type="button"
                    disabled={controlsDisabled}
                    aria-label={`Remove ${document.fileName}`}
                    onClick={() =>
                      void removeMaterial(id)
                    }
                    className="rounded-lg bg-rose-500/10 p-2 text-rose-400 disabled:opacity-50"
                  >

                    <Trash2 size={18} />

                  </button>

                </div>

                {/* Material category */}

                <div className="border-t border-slate-800 px-4 py-3">

                  <select
                    aria-label="Material category"
                    disabled={controlsDisabled}
                    value={record.category}
                    onChange={(event) =>
                      void changeCategory(
                        id,
                        event.target.value as MaterialCategory,
                      )
                    }
                    className="rounded-lg border border-slate-700 bg-[#111b2e] px-3 py-2 text-xs disabled:opacity-50"
                  >

                    {materialCategories.map((item) => (
                      <option
                        key={item}
                        value={item}
                      >
                        {item}
                      </option>
                    ))}

                  </select>

                </div>

                {/* Expanded document report */}

                {isExpanded && (
                  <div className="space-y-5 border-t border-slate-800 p-4">

                    {inspection.kind === "pdf" ? (
                      <PdfReport
                        inspection={inspection}
                      />
                    ) : (
                      <ImageReport
                        inspection={inspection}
                      />
                    )}

                    <div>

                      <p className="text-xs text-slate-500">
                        Document SHA-256
                      </p>

                      <p className="mt-1 break-all font-mono text-xs text-slate-400">
                        {id}
                      </p>

                    </div>

                    <div>

                      <p className="text-xs text-slate-500">
                        Saved on
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {new Date(
                          record.addedAt,
                        ).toLocaleString()}
                      </p>

                    </div>

                    <p className="text-xs text-slate-500">
                      Material category is student-supplied.
                      Academic verification and Eve evidence
                      registration are pending.
                    </p>

                  </div>
                )}

              </article>
            );
          })}

        </div>

      </section>

      {/* Academic analysis */}

      {privateMode ? <AcademicAnalysis
        key={JSON.stringify(records.map(record => [
          record.inspection.document.documentId,
          record.category
        ]))}
        records={records}
        disabled={controlsDisabled}
      /> : (
        <p className="rounded-xl border border-slate-700 p-4 text-sm">
          <a className="text-indigo-300 underline" href="/account">Sign in</a> to analyze private documents with the AI Tutor.
          Guest files stay in this browser.
        </p>
      )}

{/* Storage information */}

      <section className="rounded-xl border border-slate-800 bg-[#0d1525] p-4">

        <div className="flex items-start gap-3">

          <Database
            size={19}
            className="mt-1 shrink-0 text-indigo-400"
          />

          <div>

            <h4 className="text-sm font-semibold">
              {privateMode ? "Private materials" : "Guest materials"}
            </h4>

            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {privateMode
                ? "Your files and reports are available across devices under your account. Deleting a file removes it from this library on all devices."
                : "Guest files stay in this browser. Clearing site data can remove them. Sign in to upload private copies."}
            </p>

          </div>

        </div>

      </section>

    </div>
  );
}

// PDF inspection report.

function PdfReport({
  inspection,
}: {
  inspection: Extract<
    MaterialInspection,
    { kind: "pdf" }
  >;
}) {
  const document = inspection.document;

  return (
    <div className="space-y-4">

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

        {[
          ["Total pages", document.totalPages],
          ["Processed pages", document.processedPageCount],
          ["Extracted characters", document.totalCharacters],
          ["Visual review pages", document.visualReviewPages.length],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg bg-[#111b2e] p-3"
          >

            <p className="text-xs text-slate-400">
              {label}
            </p>

            <p className="mt-2 text-lg font-bold">
              {value}
            </p>

          </div>
        ))}

      </div>

      {!document.fullyProcessed && (
        <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">
          {document.unprocessedPageCount} pages
          were not processed.
        </p>
      )}

      {document.warnings.map(
        (warning, index) => (
          <p
            key={index}
            className="text-sm text-amber-300"
          >
            {warning}
          </p>
        ),
      )}

      <h5 className="text-sm font-semibold">
        Page-level extraction
      </h5>

      {document.pages.map((page) => (
        <details
          key={page.pageNumber}
          className="rounded-lg border border-slate-800 bg-[#111b2e] p-4"
        >

          <summary className="cursor-pointer text-sm">

            Page {page.pageNumber}
            {" - "}
            {humanize(page.classification)}

          </summary>

          {page.requiresVisualReview && (
            <p className="mt-3 text-xs text-amber-300">
              Visual review required.
            </p>
          )}

          <pre className="mt-4 max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-300">

            {page.text ||
              "No extractable text available."}

          </pre>

          {page.textTruncated && (
            <p className="mt-2 text-xs text-amber-300">
              Text preview truncated.
            </p>
          )}

          <p className="mt-3 text-xs text-slate-500">
            Source: {page.sourceReference}
          </p>

        </details>
      ))}

      {document.limitations.map(
        (limitation, index) => (
          <p
            key={index}
            className="text-xs text-slate-500"
          >
            {limitation}
          </p>
        ),
      )}

    </div>
  );
}

// Image inspection report.

function ImageReport({
  inspection,
}: {
  inspection: Extract<
    MaterialInspection,
    { kind: "image" }
  >;
}) {
  const document = inspection.document;

  return (
    <div className="space-y-5">

      <div className="grid gap-5 lg:grid-cols-2">

        <div className="flex items-center justify-center rounded-xl bg-black/20 p-3">

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={inspection.previewDataUrl}
            alt={`Inspection preview of ${document.fileName}`}
            className="max-h-96 max-w-full rounded-lg object-contain"
          />

        </div>

        <div className="space-y-4">

          <h5 className="font-semibold">
            Image quality measurements
          </h5>

          {[
            ["Brightness", document.metrics.brightness],
            ["Contrast", document.metrics.contrast],
            ["Laplacian variance", document.metrics.laplacianVariance],
          ].map(([label, value]) => (
            <div
              key={label}
              className="flex justify-between rounded-lg bg-[#111b2e] p-3"
            >

              <span className="text-sm text-slate-400">
                {label}
              </span>

              <span className="font-semibold">
                {value}
              </span>

            </div>
          ))}

          <p className="text-sm text-slate-300">

            Quality:{" "}

            {humanize(
              document.quality.qualityStatus,
            )}

          </p>

          <p className="text-sm text-slate-400">

            Readability:{" "}

            {humanize(
              document.quality.readabilityStatus,
            )}

          </p>

          {document.quality.flags.map((flag) => (
            <div
              key={flag}
              className="flex items-center gap-2 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300"
            >

              <AlertTriangle
                size={17}
                className="shrink-0"
              />

              {humanize(flag)}

            </div>
          ))}

          <p className="text-xs text-slate-500">
            Sharpness does not establish handwriting
            readability or academic correctness.
          </p>

        </div>

      </div>

      {document.limitations.map(
        (limitation, index) => (
          <p
            key={index}
            className="text-xs text-slate-500"
          >
            {limitation}
          </p>
        ),
      )}

    </div>
  );
}

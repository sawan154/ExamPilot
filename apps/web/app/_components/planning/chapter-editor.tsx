"use client";

import { useState } from "react";
import { Save, X, AlertTriangle } from "lucide-react";

import type {
  Chapter,
  SyllabusStatus,
  MaterialStatus,
} from "@/lib/planning/planning-types";

const field =
  "w-full rounded-xl border border-slate-700 " +
  "bg-[#0b1323] px-3 py-3 text-sm text-slate-100 " +
  "outline-none focus:border-indigo-500";

const label =
  "mb-2 block text-sm font-medium text-slate-300";

type Props = {
  chapter: Chapter;
  onSave: (chapter: Chapter) => void;
  onCancel: () => void;
};

export function ChapterEditor({
  chapter,
  onSave,
  onCancel,
}: Props) {
  const [draft, setDraft] = useState<Chapter>(chapter);

  const [error, setError] = useState("");

  const [hasEvidence, setHasEvidence] = useState(
    chapter.pastPaperEvidence !== null
  );

  const [reviewed, setReviewed] = useState(
    String(chapter.pastPaperEvidence?.papersReviewed ?? 0)
  );

  const [appearances, setAppearances] = useState(
    String(chapter.pastPaperEvidence?.appearances ?? 0)
  );

  const [marks, setMarks] = useState(
    chapter.pastPaperEvidence?.observedMarks.join(", ") ?? ""
  );

  const [sources, setSources] = useState(
    chapter.pastPaperEvidence?.sources.join("\n") ?? ""
  );

  const [notes, setNotes] = useState(
    chapter.evidenceNotes.join("\n")
  );

  function update<K extends keyof Chapter>(
    key: K,
    value: Chapter[K]
  ) {
    setDraft(previous => ({
      ...previous,
      [key]: value,
    }));
  }

  function submit() {
    setError("");

    if (!draft.title.trim()) {
      setError("Enter a chapter title.");
      return;
    }

    if (
      draft.estimatedStudyMinutes !== null &&
      (
        !Number.isInteger(draft.estimatedStudyMinutes) ||
        draft.estimatedStudyMinutes <= 0
      )
    ) {
      setError("Study duration must be a positive integer.");
      return;
    }

    let pastPaperEvidence: Chapter["pastPaperEvidence"] =
      null;

    if (hasEvidence) {
      const reviewedCount = Number(reviewed);
      const appearanceCount = Number(appearances);

      if (
        !reviewed.trim() ||
        !appearances.trim() ||
        !Number.isInteger(reviewedCount) ||
        !Number.isInteger(appearanceCount) ||
        reviewedCount <= 0 ||
        appearanceCount < 0 ||
        appearanceCount > reviewedCount
      ) {
        setError("Enter valid past-paper counts.");
        return;
      }

      const observedMarks = marks
        .split(",")
        .map(value => value.trim())
        .filter(Boolean)
        .map(Number);

      if (
        observedMarks.some(
          value => !Number.isFinite(value) || value < 0
        ) ||
        (
          appearanceCount === 0 &&
          observedMarks.length > 0
        )
      ) {
        setError("Enter valid observed examination marks.");
        return;
      }

      const sourceList = sources
        .split("\n")
        .map(value => value.trim())
        .filter(Boolean);

      if (sourceList.length === 0) {
        setError("Provide at least one source reference.");
        return;
      }

      pastPaperEvidence = {
        papersReviewed: reviewedCount,
        appearances: appearanceCount,
        observedMarks,
        sources: sourceList,
      };
    }

    try {
      onSave({
        ...draft,
        title: draft.title.trim(),
        pastPaperEvidence,

        evidenceNotes: Array.from(
          new Set([
            ...notes
              .split("\n")
              .map(value => value.trim())
              .filter(Boolean),

            "Manually supplied planning information; not independently verified.",
          ])
        ),
      });
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to save chapter."
      );
    }
  }

  return (
    <section className="rounded-2xl border border-indigo-500/30 bg-[#111b2e] p-5 md:p-6">

      <div className="mb-5 flex items-center justify-between">
        <h3 className="text-xl font-semibold">
          {chapter.title ? "Edit chapter" : "Add chapter"}
        </h3>

        <button
          type="button"
          onClick={onCancel}
          aria-label="Close chapter editor"
          className="text-slate-400 hover:text-white"
        >
          <X size={22} />
        </button>
      </div>

      <div className="grid gap-5 md:grid-cols-2">

        <div className="md:col-span-2">
          <label className={label} htmlFor="chapter-title">
            Chapter or topic title
          </label>

          <input
            id="chapter-title"
            className={field}
            value={draft.title}
            maxLength={200}
            placeholder="Example: Root locus"
            onChange={event =>
              update("title", event.target.value)
            }
          />
        </div>

        <div>
          <label className={label} htmlFor="chapter-syllabus">
            Syllabus status (student supplied)
          </label>

          <select
            id="chapter-syllabus"
            className={field}
            value={draft.syllabusStatus}
            onChange={event =>
              update(
                "syllabusStatus",
                event.target.value as SyllabusStatus
              )
            }
          >
            <option value="unverified">
              Unverified
            </option>
            <option value="confirmed">
              Confirmed by student
            </option>
            <option value="excluded">
              Excluded by student
            </option>
          </select>
        </div>

        <div>
          <label className={label} htmlFor="chapter-material">
            Material availability
          </label>

          <select
            id="chapter-material"
            className={field}
            value={draft.materialStatus}
            onChange={event =>
              update(
                "materialStatus",
                event.target.value as MaterialStatus
              )
            }
          >
            <option value="unknown">Unknown</option>
            <option value="complete">Complete</option>
            <option value="partial">Partial</option>
            <option value="missing">Missing</option>
            <option value="unreadable">Unreadable</option>
          </select>
        </div>

        <div>
          <label className={label} htmlFor="chapter-mastery">
            Self-reported mastery
          </label>

          <select
            id="chapter-mastery"
            className={field}
            value={
              draft.mastery === null
                ? "unknown"
                : String(draft.mastery)
            }
            onChange={event =>
              update(
                "mastery",
                event.target.value === "unknown"
                  ? null
                  : Number(event.target.value)
              )
            }
          >
            <option value="unknown">Not assessed</option>
            <option value="0">0% - No knowledge</option>
            <option value="0.25">25% - Limited knowledge</option>
            <option value="0.5">50% - Partial understanding</option>
            <option value="0.75">75% - Can solve typical problems</option>
            <option value="1">100% - Strong understanding</option>

            {draft.mastery !== null &&
              ![0, 0.25, 0.5, 0.75, 1].includes(draft.mastery) && (
                <option value={draft.mastery}>
                  {(draft.mastery * 100).toFixed(1)}% - Existing estimate
                </option>
              )}
          </select>
        </div>

        <div>
          <label className={label} htmlFor="chapter-duration">
            Estimated study duration (minutes)
          </label>

          <input
            id="chapter-duration"
            type="number"
            min={1}
            step={1}
            className={field}
            placeholder="Unknown if empty"
            value={draft.estimatedStudyMinutes ?? ""}
            onChange={event =>
              update(
                "estimatedStudyMinutes",
                event.target.value === ""
                  ? null
                  : Number(event.target.value)
              )
            }
          />
        </div>

        <div>
          <label className={label} htmlFor="chapter-dependency">
            Prerequisite importance
          </label>

          <select
            id="chapter-dependency"
            className={field}
            value={draft.dependencyImportance ?? "unknown"}
            onChange={event =>
              update(
                "dependencyImportance",
                event.target.value === "unknown"
                  ? null
                  : Number(event.target.value)
              )
            }
          >
            <option value="unknown">Unknown</option>
            <option value="0">None</option>
            <option value="0.25">Low</option>
            <option value="0.5">Moderate</option>
            <option value="0.8">High</option>
            <option value="1">Essential</option>

            {draft.dependencyImportance !== null &&
              ![0, 0.25, 0.5, 0.8, 1].includes(
                draft.dependencyImportance
              ) && (
                <option value={draft.dependencyImportance}>
                  Existing estimate
                </option>
              )}
          </select>
        </div>

        <div>
          <label className={label} htmlFor="chapter-confidence">
            Evidence confidence:{" "}
            {Math.round(draft.evidenceConfidence * 100)}%
          </label>

          <input
            id="chapter-confidence"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={draft.evidenceConfidence}
            onChange={event =>
              update(
                "evidenceConfidence",
                Number(event.target.value)
              )
            }
            className="mt-3 w-full accent-indigo-500"
          />

          <p className="mt-2 text-xs text-slate-500">
            Subjective estimate, not verified confidence.
          </p>
        </div>

        <div className="md:col-span-2">
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={hasEvidence}
              onChange={event =>
                setHasEvidence(event.target.checked)
              }
              className="accent-indigo-500"
            />

            Historical examination evidence available
          </label>
        </div>

        {hasEvidence && (
          <>
            <div>
              <label className={label} htmlFor="papers-reviewed">
                Papers reviewed
              </label>

              <input
                id="papers-reviewed"
                type="number"
                min={1}
                className={field}
                value={reviewed}
                onChange={event =>
                  setReviewed(event.target.value)
                }
              />
            </div>

            <div>
              <label className={label} htmlFor="paper-appearances">
                Papers containing this topic
              </label>

              <input
                id="paper-appearances"
                type="number"
                min={0}
                className={field}
                value={appearances}
                onChange={event =>
                  setAppearances(event.target.value)
                }
              />
            </div>

            <div className="md:col-span-2">
              <label className={label} htmlFor="observed-marks">
                Observed marks (comma separated)
              </label>

              <input
                id="observed-marks"
                className={field}
                value={marks}
                placeholder="10, 10"
                onChange={event =>
                  setMarks(event.target.value)
                }
              />
            </div>

            <div className="md:col-span-2">
              <label className={label} htmlFor="paper-sources">
                Source references (one per line)
              </label>

              <textarea
                id="paper-sources"
                className={field}
                rows={3}
                value={sources}
                onChange={event =>
                  setSources(event.target.value)
                }
              />
            </div>
          </>
        )}

        <div className="md:col-span-2">
          <label className={label} htmlFor="chapter-notes">
            Evidence notes and assumptions
          </label>

          <textarea
            id="chapter-notes"
            className={field}
            rows={4}
            value={notes}
            onChange={event =>
              setNotes(event.target.value)
            }
          />
        </div>

      </div>

      {error && (
        <div role="alert" className="mt-4 flex gap-2 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">

        <button
          type="button"
          onClick={submit}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold hover:bg-indigo-500"
        >
          <Save size={17} />
          Save chapter
        </button>

        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-700 px-5 py-3 text-sm"
        >
          Cancel
        </button>

      </div>

    </section>
  );
}
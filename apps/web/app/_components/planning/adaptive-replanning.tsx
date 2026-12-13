"use client";

import { useEffect, useRef, useState } from "react";

import {
    RefreshCw,
    Clock,
    Brain,
    AlertTriangle,
    Calculator,
    CheckCircle2,
} from "lucide-react";

import {
    getAssessmentHistory,
    type SavedAssessment,
} from "@/lib/practice/assessment-storage";

import {
    getEligibleAssessments,
    importAssessmentEvidence,
} from "@/lib/practice/assessment-replanning";

import type {
    Chapter,
} from "@/lib/planning/planning-types";

import {
    formatMinutes,
} from "@/lib/planning/planning-types";

import type {
    SavedPlanVersion,
} from "@/lib/planning/plan-types";

import type {
    ChapterReplanDraft,
    FreeWindow,
    ReplanDraft,
    ReplanPreview,
} from "@/lib/planning/replan-types";

import {
    createReplanDraft,
} from "@/lib/planning/replan-types";

import {
    calculateRemainingTime,
} from "@/lib/planning/remaining-time";

import {
    buildReplanRequest,
} from "@/lib/planning/replan-request";

import {
    requestReplan,
} from "@/lib/planning/planning-client";

import { ReplanComparison } from "./replan-comparison";

type Props = {
    sourcePlan: SavedPlanVersion;
    chapters: Chapter[];
    freeWindows: FreeWindow[];
    reservedBufferMinutes: number;
    initialEffectiveFrom: string;
    disabled?: boolean;
    onApply: (preview: ReplanPreview) => void;
};

const inputClass =
    "w-full rounded-xl border border-slate-700 " +
    "bg-[#0d1525] px-3 py-2.5 text-sm " +
    "text-slate-100 outline-none focus:border-indigo-500";

function toLocalInput(value: string) {
    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
        return "";
    }

    const local = new Date(
        date.getTime() -
        date.getTimezoneOffset() * 60_000
    );

    return local.toISOString().slice(0, 16);
}

export function AdaptiveReplanning({
    sourcePlan,
    chapters: originalChapters,
    freeWindows: originalFreeWindows,
    reservedBufferMinutes: originalBufferMinutes,
    initialEffectiveFrom: originalEffectiveFrom,
    onApply,
    disabled = false,
}: Props) {
    const context = sourcePlan.replanContext;

    const chapters =
        context?.chapters ?? originalChapters;

    const freeWindows =
        context?.freeWindows ?? originalFreeWindows;

    const reservedBufferMinutes =
        context?.reservedBufferMinutes ??
        originalBufferMinutes;

    const initialEffectiveFrom =
        context?.replanFrom ??
        originalEffectiveFrom;

    const [draft, setDraft] = useState<ReplanDraft>(
        () => {
            const initial = createReplanDraft(
                chapters,
                initialEffectiveFrom
            );

            if (!context) {
                return initial;
            }

            const savedProgress = new Map(
                context.progress.map(item => [
                    item.chapterId,
                    item,
                ])
            );

            return {
                ...initial,

                unexpectedLostMinutes: 0,

                chapters: initial.chapters.map(chapter => {
                    const saved = savedProgress.get(
                        chapter.chapterId
                    );

                    if (!saved) {
                        return chapter;
                    }

                    return {
                        ...chapter,

                        completedLearningMinutes:
                            saved.completedLearningMinutes,

                        completedPreparationMinutes:
                            saved.completedPreparationMinutes,

                        additionalPracticeMinutes:
                            saved.additionalPracticeMinutes,
                    };
                }),
            };
        }
    );

    const [preview, setPreview] =
        useState<ReplanPreview | null>(null);

    const [busy, setBusy] = useState(false);

    const [error, setError] = useState("");
    const [assessments, setAssessments] =
        useState<SavedAssessment[]>([]);

    const [assessmentNotice, setAssessmentNotice] =
        useState("");

    const [assessmentError, setAssessmentError] =
        useState("");

    useEffect(() => {
        try {
            const history = getAssessmentHistory(
                sourcePlan.profileKey
            );

            setAssessments(history);
            setAssessmentError("");

        } catch (failure) {
            setAssessmentError(
                failure instanceof Error
                    ? failure.message
                    : "Unable to retrieve assessment history."
            );
        }
    }, [sourcePlan.profileKey, sourcePlan.planId]);

    const requestRef =
        useRef<AbortController | null>(null);

    useEffect(() => {
        return () => requestRef.current?.abort();
    }, []);

    const controlsDisabled = disabled || busy;
    const eligibleAssessments =
        getEligibleAssessments(
            assessments,
            sourcePlan,
            draft
        ).filter(assessment =>
            draft.chapters.some(chapter =>
                chapter.chapterId === assessment.chapterId &&
                chapter.syllabusStatus !== "excluded"
            )
        );

    function applyAssessmentEvidence() {
        if (
            controlsDisabled ||
            eligibleAssessments.length === 0
        ) {
            return;
        }

        setDraft(previous =>
            importAssessmentEvidence(
                previous,
                eligibleAssessments
            )
        );

        setPreview(null);
        setError("");

        setAssessmentNotice(
            `Imported assessment evidence for ` +
            `${eligibleAssessments.length} chapter(s). ` +
            "Review the updated mastery and practice " +
            "requirements before previewing your timetable."
        );
    }

    function updateDraft(
        patch: Partial<ReplanDraft>
    ) {
        setDraft(previous => ({
            ...previous,
            ...patch,
        }));

        setPreview(null);
        setError("");
    }

function updateChapter(
    chapterId: string,
    patch: Partial<ChapterReplanDraft>
) {
    setDraft(previous => {
        const current = previous.chapters.find(
            chapter => chapter.chapterId === chapterId
        );

        const overridesEvidence =
            current !== undefined &&
            (
                (
                    patch.mastery !== undefined &&
                    patch.mastery !== current.mastery
                ) ||
                (
                    patch.additionalPracticeMinutes !== undefined &&
                    patch.additionalPracticeMinutes !==
                        current.additionalPracticeMinutes
                ) ||
                patch.syllabusStatus === "excluded"
            );

        const invalidatedIds = new Set(
            overridesEvidence
                ? assessments
                    .filter(
                        assessment =>
                            assessment.chapterId === chapterId
                    )
                    .map(
                        assessment => assessment.assessmentId
                    )
                : []
        );

        return {
            ...previous,

            importedAssessmentIds:
                (previous.importedAssessmentIds ?? [])
                    .filter(id => !invalidatedIds.has(id)),

            chapters: previous.chapters.map(chapter =>
                chapter.chapterId === chapterId
                    ? { ...chapter, ...patch }
                    : chapter
            ),
        };
    });

    setAssessmentNotice("");
    setPreview(null);
    setError("");
}

    let remainingTime:
        ReturnType<typeof calculateRemainingTime> | null =
        null;

    let timeError = "";

    try {
        remainingTime = calculateRemainingTime({
            freeWindows,
            effectiveFrom: draft.effectiveFrom,
            unexpectedLostMinutes:
                draft.unexpectedLostMinutes,
            reservedBufferMinutes,
        });
    } catch (failure) {
        timeError =
            failure instanceof Error
                ? failure.message
                : "Invalid remaining time.";
    }

    async function calculateReplan() {
        if (
            controlsDisabled ||
            requestRef.current
        ) return;

        setError("");
        setPreview(null);

        const controller = new AbortController();

        requestRef.current = controller;
        setBusy(true);

        try {
            if (
                Date.parse(draft.effectiveFrom) <
                Date.parse(initialEffectiveFrom)
            ) {
                throw new Error(
                    "Replanning cannot begin before the " +
                    "original preparation start."
                );
            }

            const prepared = buildReplanRequest({
                sourcePlan,
                chapters,
                freeWindows,
                reservedBufferMinutes,
                draft,
            });

            const response = await requestReplan(
                prepared.request,
                controller.signal
            );

            if (!controller.signal.aborted) {
                setPreview({
                    sourcePlanId: sourcePlan.planId,
                    draft,
                    request: prepared.request,
                    remainingTime: prepared.remainingTime,
                    result: response.replan,
                    calculatedAt: new Date().toISOString(),
                });
            }

        } catch (failure) {
            if (!controller.signal.aborted) {
                setError(
                    failure instanceof Error
                        ? failure.message
                        : "Unable to calculate revised plan."
                );
            }

        } finally {
            if (requestRef.current === controller) {
                requestRef.current = null;
            }

            if (!controller.signal.aborted) {
                setBusy(false);
            }
        }
    }
    function applyRevisedPlan() {
        if (
            controlsDisabled ||
            !preview ||
            !preview.result.revisedPlan
        ) {
            return;
        }

        setError("");

        try {
            onApply(preview);
            setPreview(null);
        } catch (failure) {
            setError(
                failure instanceof Error
                    ? failure.message
                    : "Unable to save revised timetable."
            );
        }
    }
    return (
        <section className="space-y-6 rounded-2xl border border-slate-800 bg-[#111b2e] p-5">

            <div className="flex items-center gap-3">

                <RefreshCw
                    size={25}
                    className="text-indigo-400"
                />

                <h3 className="text-xl font-semibold">
                    Adaptive replanning
                </h3>

            </div>

            <p className="text-sm leading-relaxed text-slate-400">
                Adjust your preparation strategy when available
                time, completed work, mastery or study materials
                change. Your existing timetable remains unchanged
                while you preview a revised plan.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                <div className="rounded-xl bg-[#0d1525] p-4">

                    <p className="text-xs text-slate-400">
                        Current plan
                    </p>

                    <p className="mt-2 text-2xl font-bold text-indigo-300">
                        Version {sourcePlan.version}
                    </p>

                </div>

                <div className="rounded-xl bg-[#0d1525] p-4">

                    <p className="text-xs text-slate-400">
                        Current study budget
                    </p>

                    <p className="mt-2 text-2xl font-bold text-indigo-300">
                        {formatMinutes(
                            sourcePlan.plan.summary.availableStudyMinutes
                        )}
                    </p>

                </div>

            </div>
            <div className="space-y-4 rounded-xl border border-violet-500/20 bg-violet-500/5 p-5">

                <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0d1525] p-4">

                    <div className="flex items-center gap-2">

                        <Clock
                            size={20}
                            className="text-indigo-400"
                        />


                        <div className="flex items-center gap-3">

                            <Brain
                                size={22}
                                className="text-violet-400"
                            />

                            <h4 className="font-semibold">
                                Assessment-driven recommendations
                            </h4>

                        </div>

                        <p className="text-sm leading-relaxed text-slate-400">
                            Import recent practice results to update
                            chapter mastery and recommended practice time.
                            Your active timetable remains unchanged until
                            you approve a revision.
                        </p>

                        {assessmentError && (
                            <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">
                                {assessmentError}
                            </p>
                        )}

                        {eligibleAssessments.length === 0 && (
                            <div className="rounded-xl bg-[#0d1525] p-4">

                                <p className="text-sm text-slate-300">
                                    No eligible new assessments.
                                </p>

                                <p className="mt-2 text-xs text-slate-500">
                                    Complete a practice assessment with
                                    sufficient evidence confidence to
                                    generate new recommendations.
                                </p>

                            </div>
                        )}

                        {eligibleAssessments.map(assessment => {

                            const chapter = draft.chapters.find(
                                item =>
                                    item.chapterId === assessment.chapterId
                            );

                            return (
                                <article
                                    key={assessment.assessmentId}
                                    className="space-y-4 rounded-xl border border-slate-800 bg-[#0d1525] p-4"
                                >

                                    <div className="flex flex-wrap items-center justify-between gap-2">

                                        <h5 className="font-semibold text-violet-300">
                                            {assessment.chapterTitle}
                                        </h5>

                                        <span className="rounded-lg bg-violet-500/10 px-3 py-1 text-xs text-violet-300">
                                            Curated assessment
                                        </span>

                                    </div>

                                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

                                        <div>

                                            <p className="text-xs text-slate-400">
                                                Current mastery
                                            </p>

                                            <p className="mt-2 text-xl font-bold">
                                                {chapter?.mastery == null
                                                    ? "Unknown"
                                                    : `${(chapter.mastery * 100).toFixed(1)}%`}
                                            </p>

                                        </div>

                                        <div>

                                            <p className="text-xs text-slate-400">
                                                Assessed mastery
                                            </p>

                                            <p className="mt-2 text-xl font-bold text-violet-300">
                                                {(assessment.updatedMastery * 100).toFixed(1)}%
                                            </p>

                                        </div>

                                        <div>

                                            <p className="text-xs text-slate-400">
                                                Evidence confidence
                                            </p>

                                            <p className="mt-2 text-xl font-bold text-cyan-300">
                                                {(assessment.evidenceConfidence * 100).toFixed(1)}%
                                            </p>

                                        </div>

                                        <div>

                                            <p className="text-xs text-slate-400">
                                                Recommended practice
                                            </p>

                                            <p className="mt-2 text-xl font-bold text-amber-300">
                                                {formatMinutes(
                                                    assessment.remediationEstimateMinutes
                                                )}
                                            </p>

                                        </div>

                                    </div>

                                    {assessment.weakConcepts.length > 0 && (
                                        <div>

                                            <p className="text-xs font-medium text-slate-400">
                                                Identified weak concepts
                                            </p>

                                            <div className="mt-2 flex flex-wrap gap-2">

                                                {assessment.weakConcepts.map(concept => (
                                                    <span
                                                        key={concept.concept}
                                                        className="rounded-lg bg-red-500/10 px-3 py-1.5 text-xs text-red-300"
                                                    >
                                                        {concept.concept}
                                                    </span>
                                                ))}

                                            </div>

                                        </div>
                                    )}

                                    <p className="text-xs leading-relaxed text-slate-400">
                                        {assessment.recommendedAction}
                                    </p>

                                    <p className="text-xs text-slate-500">
                                        Assessed:{" "}
                                        {new Date(
                                            assessment.recordedAt
                                        ).toLocaleString()}
                                    </p>

                                </article>
                            );
                        })}

                        {eligibleAssessments.length > 0 && (
                            <button
                                type="button"
                                disabled={controlsDisabled}
                                onClick={applyAssessmentEvidence}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-40"
                            >

                                <Brain size={18} />

                                Import assessment evidence

                            </button>
                        )}

                        {assessmentNotice && (
                            <div
                                role="status"
                                className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-300"
                            >
                                {assessmentNotice}
                            </div>
                        )}

                        <p className="text-xs leading-relaxed text-slate-500">
                            Assessment recommendations are provisional.
                            Repeated imports do not accumulate additional
                            practice time. Existing completed progress
                            is preserved.
                        </p>

                    </div>

                    <h4 className="font-semibold">
                        What has changed?
                    </h4>

                </div>

                <label className="block space-y-2">

                    <span className="text-sm text-slate-300">
                        Reason for replanning
                    </span>

                    <textarea
                        className={inputClass}
                        rows={3}
                        maxLength={1000}
                        disabled={controlsDisabled}
                        value={draft.reason}
                        placeholder="Explain the changes to your preparation..."
                        onChange={event =>
                            updateDraft({
                                reason: event.target.value,
                            })
                        }
                    />

                </label>

                <div className="grid gap-4 md:grid-cols-2">

                    <label className="block space-y-2">

                        <span className="text-sm text-slate-300">
                            Replan from
                        </span>

                        <input
                            type="datetime-local"
                            className={inputClass}
                            disabled={controlsDisabled}
                            min={toLocalInput(initialEffectiveFrom)}
                            value={toLocalInput(draft.effectiveFrom)}
                            onChange={event => {
                                const value = new Date(
                                    event.target.value
                                );

                                updateDraft({
                                    effectiveFrom:
                                        Number.isFinite(value.getTime())
                                            ? value.toISOString()
                                            : "",
                                });
                            }}
                        />

                    </label>

                    <label className="block space-y-2">

                        <span className="text-sm text-slate-300">
                            Additional future time lost (minutes)
                        </span>

                        <input
                            type="number"
                            min={0}
                            step={1}
                            className={inputClass}
                            disabled={controlsDisabled}
                            value={draft.unexpectedLostMinutes}
                            onChange={event =>
                                updateDraft({
                                    unexpectedLostMinutes:
                                        Number(event.target.value),
                                })
                            }
                        />

                    </label>

                </div>

                <p className="text-xs leading-relaxed text-slate-500">
                    Elapsed free time is removed automatically.
                    Enter only additional future time loss here.
                    Do not include elapsed time again.
                </p>

            </div>

            {timeError && (
                <p
                    role="alert"
                    className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300"
                >
                    {timeError}
                </p>
            )}

            {remainingTime && (
                <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0d1525] p-4">

                    <h4 className="font-semibold">
                        Remaining time calculation
                    </h4>

                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

                        {[
                            {
                                label: "Elapsed free time",
                                minutes: remainingTime.elapsedWindowMinutes,
                                color: "text-slate-300",
                            },
                            {
                                label: "Additional time lost",
                                minutes: remainingTime.unexpectedLostMinutes,
                                color: "text-red-300",
                            },
                            {
                                label: "Reserved buffer",
                                minutes: remainingTime.reservedBufferMinutes,
                                color: "text-cyan-300",
                            },
                            {
                                label: "Remaining study",
                                minutes:
                                    remainingTime.remainingAvailableStudyMinutes,
                                color: "text-emerald-300",
                            },
                        ].map(item => (
                            <div
                                key={item.label}
                                className="rounded-xl bg-slate-800/40 p-3"
                            >

                                <p className="text-xs text-slate-400">
                                    {item.label}
                                </p>

                                <p className={`mt-2 text-xl font-bold ${item.color}`}>
                                    {formatMinutes(item.minutes)}
                                </p>

                            </div>
                        ))}

                    </div>
                    {context && (
                        <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4">

                            <p className="text-xs text-slate-400">
                                Previously recorded future time loss
                            </p>

                            <p className="mt-2 text-xl font-bold text-indigo-300">
                                {formatMinutes(
                                    context.cumulativeFutureTimeLostMinutes
                                )}
                            </p>

                            <p className="mt-2 text-xs text-slate-400">
                                This time has already been removed from
                                the available windows. Do not enter it again.
                            </p>

                        </div>
                    )}

                    {remainingTime.warnings.map(warning => (
                        <p
                            key={warning}
                            className="text-xs text-amber-300"
                        >
                            {warning}
                        </p>
                    ))}

                </div>
            )}

            <div className="space-y-4">

                <div className="flex items-center gap-2">

                    <Brain
                        size={21}
                        className="text-indigo-400"
                    />

                    <h4 className="font-semibold">
                        Update chapter progress
                    </h4>

                </div>

                <p className="text-xs leading-relaxed text-slate-400">
                    Previously saved progress is restored automatically.
                    Enter cumulative completed minutes and total additional
                    practice, not just the latest session.
                    Completed time does not automatically establish mastery.
                    Updates may come from student reports or saved
                    assessment evidence. Mastery estimates remain
                    provisional.
                </p>

                {chapters.map(chapter => {
                    const edited = draft.chapters.find(
                        item => item.chapterId === chapter.chapterId
                    );

                    if (!edited) return null;

                    return (
                        <details
                            key={chapter.chapterId}
                            className="rounded-xl border border-slate-800 bg-[#0d1525] p-4"
                        >

                            <summary className="cursor-pointer font-medium text-indigo-300">

                                {chapter.title}

                                <span className="ml-3 text-xs text-slate-500">
                                    {edited.completedLearningMinutes} min completed
                                </span>

                            </summary>

                            <div className="mt-5 grid gap-4 md:grid-cols-2">

                                <label className="space-y-2">

                                    <span className="text-sm text-slate-400">
                                        Completed learning (minutes)
                                    </span>

                                    <input
                                        type="number"
                                        min={0}
                                        step={1}
                                        className={inputClass}
                                        disabled={controlsDisabled}
                                        value={edited.completedLearningMinutes}
                                        onChange={event =>
                                            updateChapter(chapter.chapterId, {
                                                completedLearningMinutes:
                                                    Number(event.target.value),
                                            })
                                        }
                                    />

                                </label>

                                <label className="space-y-2">

                                    <span className="text-sm text-slate-400">
                                        Completed preparation (minutes)
                                    </span>

                                    <input
                                        type="number"
                                        min={0}
                                        step={1}
                                        className={inputClass}
                                        disabled={controlsDisabled}
                                        value={edited.completedPreparationMinutes}
                                        onChange={event =>
                                            updateChapter(chapter.chapterId, {
                                                completedPreparationMinutes:
                                                    Number(event.target.value),
                                            })
                                        }
                                    />

                                </label>

                                <label className="space-y-2">

                                    <span className="text-sm text-slate-400">
                                        Updated mastery
                                    </span>

                                    <select
                                        className={inputClass}
                                        disabled={controlsDisabled}
                                        value={
                                            edited.mastery === null
                                                ? "unknown"
                                                : String(edited.mastery)
                                        }
                                        onChange={event =>
                                            updateChapter(chapter.chapterId, {
                                                mastery:
                                                    event.target.value === "unknown"
                                                        ? null
                                                        : Number(event.target.value),
                                            })
                                        }
                                    >

                                        {chapter.mastery === null && (
                                            <option value="unknown">
                                                Not assessed
                                            </option>
                                        )}

                                        {Array.from(
                                            new Set([
                                                0,
                                                0.25,
                                                0.5,
                                                0.55,
                                                0.75,
                                                1,
                                                ...(edited.mastery === null
                                                    ? []
                                                    : [edited.mastery]),
                                            ])
                                        )
                                            .sort((a, b) => a - b)
                                            .map(value => (
                                                <option
                                                    key={value}
                                                    value={String(value)}
                                                >
                                                    {Math.round(value * 100)}%
                                                </option>
                                            ))}

                                    </select>

                                </label>

                                <label className="space-y-2">

                                    <span className="text-sm text-slate-400">
                                        Material availability
                                    </span>

                                    <select
                                        className={inputClass}
                                        disabled={controlsDisabled}
                                        value={edited.materialStatus}
                                        onChange={event =>
                                            updateChapter(chapter.chapterId, {
                                                materialStatus:
                                                    event.target.value as
                                                    Chapter["materialStatus"],
                                            })
                                        }
                                    >

                                        {[
                                            "complete",
                                            "partial",
                                            "missing",
                                            "unreadable",
                                            "unknown",
                                        ].map(value => (
                                            <option key={value} value={value}>
                                                {value}
                                            </option>
                                        ))}

                                    </select>

                                </label>

                                <label className="space-y-2">

                                    <span className="text-sm text-slate-400">
                                        Syllabus status (manual)
                                    </span>

                                    <select
                                        className={inputClass}
                                        disabled={controlsDisabled}
                                        value={edited.syllabusStatus}
                                        onChange={event =>
                                            updateChapter(chapter.chapterId, {
                                                syllabusStatus:
                                                    event.target.value as
                                                    Chapter["syllabusStatus"],
                                            })
                                        }
                                    >

                                        <option value="confirmed">
                                            Confirmed by student
                                        </option>

                                        <option value="unverified">
                                            Unverified
                                        </option>

                                        <option value="excluded">
                                            Excluded by student
                                        </option>

                                    </select>

                                </label>

                                <label className="space-y-2">

                                    <span className="text-sm text-slate-400">
                                        Total additional practice (minutes)
                                    </span>

                                    <input
                                        type="number"
                                        min={0}
                                        step={1}
                                        className={inputClass}
                                        disabled={controlsDisabled}
                                        value={edited.additionalPracticeMinutes}
                                        onChange={event =>
                                            updateChapter(chapter.chapterId, {
                                                additionalPracticeMinutes:
                                                    Number(event.target.value),
                                            })
                                        }
                                    />

                                </label>

                            </div>

                        </details>
                    );
                })}

            </div>

            {error && (
                <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl bg-red-500/10 p-4 text-sm text-red-300"
                >
                    <AlertTriangle size={19} />
                    {error}
                </div>
            )}

            <button
                type="button"
                disabled={
                    controlsDisabled ||
                    Boolean(timeError) ||
                    !draft.reason.trim()
                }
                onClick={calculateReplan}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >

                <Calculator size={19} />

                {busy
                    ? "Calculating revised plan..."
                    : "Preview revised timetable"}

            </button>

            {preview && (
                <>

                    <div className="flex items-center gap-2 text-sm text-emerald-300">

                        <CheckCircle2 size={18} />

                        Revised plan calculated successfully.
                        Original plan remains unchanged.

                    </div>

                    <ReplanComparison
                        sourcePlan={sourcePlan}
                        preview={preview}
                    />
                    <button
                        type="button"
                        disabled={
                            controlsDisabled ||
                            !preview.result.revisedPlan
                        }
                        onClick={applyRevisedPlan}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <CheckCircle2 size={19} />

                        Apply revised plan
                    </button>

                    <p className="text-xs text-slate-400">
                        Applying this revision creates a new active
                        timetable version. Previous versions are retained.
                    </p>

                </>
            )}

            <p className="text-xs text-slate-500">
                Deterministic replanning. No AI credits required.
                Revised plans are previews until explicitly saved.
            </p>

        </section>
    );
}
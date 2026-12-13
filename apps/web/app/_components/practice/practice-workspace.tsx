"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  BookOpen,
  Brain,
  Lightbulb,
  Eye,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

import {
  saveAssessment,
} from "../../../lib/practice/assessment-storage";

import {
  getPracticeProfile,
  resolvePreviousMastery,
} from "../../../lib/practice/practice-profile";

import {
  loadPracticeChapters,
  createPracticeSession,
  requestPracticeAssistance,
  evaluatePracticeSession,
} from "../../../lib/practice/practice-client";

import type {
  PracticeChapter,
  PracticeSession,
  PracticeResult,
  AnswerValue,
  AssistanceLevel,
} from "../../../lib/practice/practice-types";

import {
  PracticeResults,
} from "./practice-results";

type QuestionAssistance = {
  level: AssistanceLevel;
  hint?: string;
  solution?: string;
  expectedAnswer?: string;
};

export function PracticeWorkspace() {
  const [chapters, setChapters] =
    useState<PracticeChapter[]>([]);

  const [selectedChapter, setSelectedChapter] =
    useState("");

  const [previousMastery, setPreviousMastery] =
    useState("");

  const [session, setSession] =
    useState<PracticeSession | null>(null);

  const [result, setResult] =
    useState<PracticeResult | null>(null);

  const [answers, setAnswers] =
    useState<Record<string, AnswerValue>>({});

  const [assistance, setAssistance] =
    useState<Record<string, QuestionAssistance>>({});

  const [questionIndex, setQuestionIndex] =
    useState(0);

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const requestLock = useRef(false);
  const [profileKey, setProfileKey] =
  useState<string | null>(null);

const [studentName, setStudentName] =
  useState("");

const [storageNotice, setStorageNotice] =
  useState("");

const [masterySource, setMasterySource] =
  useState("Not assessed");

const [assessmentSaved, setAssessmentSaved] =
  useState(false);

const assessmentProfileRef =
  useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    loadPracticeChapters()
      .then(items => {
        if (cancelled) return;

        setChapters(items);

        setSelectedChapter(
          items[0]?.chapterId ?? ""
        );
      })
      .catch(error => {
        if (!cancelled) {
          setError(
            error instanceof Error
              ? error.message
              : "Unable to load chapters."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
  try {
    const profile = getPracticeProfile();

    setProfileKey(
      profile?.profileKey ?? null
    );

    setStudentName(
      profile?.studentName ?? ""
    );

    if (!profile) {
      setStorageNotice(
        "Complete student onboarding to enable " +
        "persistent assessment history."
      );
    }
  } catch (failure) {
    setStorageNotice(
      failure instanceof Error
        ? failure.message
        : "Unable to retrieve student profile."
    );
  }
}, []);

useEffect(() => {
  if (!selectedChapter || session) return;

  try {
    const resolved =
      resolvePreviousMastery(selectedChapter);

    setPreviousMastery(
      resolved.mastery === null
        ? ""
        : String(
            Number(
              (resolved.mastery * 100).toFixed(6)
            )
          )
    );

    const labels = {
      assessment: "Latest saved assessment",
      active_plan: "Active study plan",
      chapter_collection: "Saved chapter estimate",
      unknown: "Not assessed",
    };

    setMasterySource(
      labels[resolved.source]
    );

  } catch (failure) {
    setPreviousMastery("");
    setMasterySource("Unavailable");

    setStorageNotice(
      failure instanceof Error
        ? failure.message
        : "Unable to retrieve previous mastery."
    );
  }
}, [selectedChapter, session, profileKey]);
  async function start() {
    if (
      !selectedChapter ||
      requestLock.current
    ) return;

    requestLock.current = true;

    setBusy(true);
    setError("");

    try {
      const mastery =
        previousMastery === ""
          ? null
          : Number(previousMastery) / 100;

      if (
        mastery !== null &&
        (
          !Number.isFinite(mastery) ||
          mastery < 0 ||
          mastery > 1
        )
      ) {
        throw new Error(
          "Mastery must be between 0 and 100."
        );
      }

      const created =
        await createPracticeSession(
          selectedChapter,
          mastery
        );
      assessmentProfileRef.current = profileKey;

setAssessmentSaved(false);
setStorageNotice("");
      setSession(created);
      setAnswers({});
      setAssistance({});
      setQuestionIndex(0);
      setResult(null);

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to start assessment."
      );
    } finally {
      requestLock.current = false;
      setBusy(false);
    }
  }

  async function reveal(
    kind: "hint" | "solution"
  ) {
    if (!session || requestLock.current) return;

    const question =
      session.questions[questionIndex];

    if (
      kind === "solution" &&
      !window.confirm(
        "Revealing the solution will reduce " +
        "the independent mastery evidence " +
        "for this question. Continue?"
      )
    ) {
      return;
    }

    requestLock.current = true;

    setBusy(true);
    setError("");

    try {
      const response =
        await requestPracticeAssistance(
          session.assessmentId,
          question.questionId,
          kind
        );

      setAssistance(previous => ({
        ...previous,

        [question.questionId]: {
          ...previous[question.questionId],

          level: response.assistance,

          ...(kind === "hint"
            ? {
                hint: response.content,
              }
            : {
                solution: response.content,

                expectedAnswer:
                  response.expectedAnswer,
              }),
        },
      }));

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to retrieve assistance."
      );
    } finally {
      requestLock.current = false;
      setBusy(false);
    }
  }

  async function submit() {
    if (!session || requestLock.current) return;

    const submission = session.questions.map(
      question => ({
        questionId: question.questionId,

        answer:
          answers[question.questionId] ?? null,
      })
    );

    const unanswered = submission.filter(
      item =>
        item.answer === null ||
        item.answer === ""
    ).length;

    const message = unanswered > 0
      ? `You have ${unanswered} unanswered questions. Submit anyway?`
      : "Submit this assessment for final grading?";

    if (!window.confirm(message)) return;

    requestLock.current = true;

    setBusy(true);
    setError("");

    try {
      const evaluation =
        await evaluatePracticeSession(
          session.assessmentId,
          submission
        );

      setResult(evaluation);

setAssessmentSaved(false);

try {
  const capturedProfileKey =
    assessmentProfileRef.current;

  if (!capturedProfileKey) {
    setStorageNotice(
      "Assessment completed, but no student " +
      "profile was associated with this session."
    );
  } else {
    saveAssessment(
      capturedProfileKey,
      session.assessmentId,
      evaluation
    );

    setAssessmentSaved(true);
    setStorageNotice("");
  }
} catch (failure) {
  setStorageNotice(
    "Assessment completed, but history could " +
    "not be saved: " +
    (
      failure instanceof Error
        ? failure.message
        : "Unknown storage error."
    )
  );
}

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Assessment submission failed."
      );
    } finally {
      requestLock.current = false;
      setBusy(false);
    }
  }

  function restart() {
  setSession(null);
  setResult(null);
  setAnswers({});
  setAssistance({});
  setQuestionIndex(0);
  setError("");
  setStorageNotice("");
  setAssessmentSaved(false);

  assessmentProfileRef.current = null;
}

  function updateAnswer(
    questionId: string,
    value: AnswerValue
  ) {
    setAnswers(previous => ({
      ...previous,
      [questionId]: value,
    }));
  }

  const question =
    session?.questions[questionIndex];

  const currentAssistance = question
    ? assistance[question.questionId]
    : undefined;

  const answeredCount = session
    ? session.questions.filter(item => {
        const answer = answers[item.questionId];

        return (
          answer !== undefined &&
          answer !== null &&
          answer !== ""
        );
      }).length
    : 0;

  return (
    <div className="space-y-6">

      <div>
        <div className="flex items-center gap-3">
          <Brain className="h-7 w-7 text-violet-400" />

          <h1 className="text-2xl font-bold text-white">
            Intelligent Practice
          </h1>
        </div>

        <p className="mt-2 text-sm text-slate-400">
          Test independent understanding, identify
          weak concepts and improve your preparation.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300"
        >
          <AlertTriangle className="h-5 w-5 shrink-0" />
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-3 text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading practice chapters...
        </div>
      )}

      {!loading && !session && !result && (
        <div className="space-y-6">

          <div className="grid gap-4 sm:grid-cols-2">

            {chapters.map(chapter => (
              <button
                type="button"
                key={chapter.chapterId}
                disabled={busy}
                onClick={() =>
                  setSelectedChapter(
                    chapter.chapterId
                  )
                }
                className={`rounded-2xl border p-5 text-left transition ${
                  selectedChapter === chapter.chapterId
                    ? "border-violet-500 bg-violet-500/10"
                    : "border-slate-800 bg-slate-900/60 hover:border-slate-600"
                }`}
              >

                <div className="flex items-center justify-between">

                  <BookOpen className="h-6 w-6 text-violet-400" />

                  {selectedChapter === chapter.chapterId && (
                    <CheckCircle2 className="h-5 w-5 text-violet-400" />
                  )}

                </div>

                <h3 className="mt-4 font-semibold text-white">
                  {chapter.chapterTitle}
                </h3>

                <p className="mt-2 text-sm text-slate-400">
                  {chapter.questionCount} questions
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  Curated Control Systems question bank
                </p>

              </button>
            ))}

          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">

            <label
              htmlFor="practice-mastery"
              className="text-sm font-medium text-slate-300"
            >
              Estimated current mastery (%)
            </label>

            <input
              id="practice-mastery"
              type="number"
              min={0}
              max={100}
              disabled={busy}
              value={previousMastery}
             onChange={event => {
  setPreviousMastery(
    event.target.value
  );

  setMasterySource(
    "Manual student estimate"
  );
}}
              placeholder="Leave blank if unknown"
              className="mt-3 block w-full max-w-sm rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-violet-500"
            />
            <p className="mt-3 text-sm text-violet-300">
  Mastery source: {masterySource}
</p>

            <p className="mt-3 text-xs text-slate-500">
              This is a provisional self-reported
              estimate, not demonstrated mastery.
            </p>

            <button
              type="button"
              disabled={!selectedChapter || busy}
              onClick={start}
              className="mt-5 flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-medium text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {busy && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}

              Start assessment
            </button>

          </div>

          <p className="text-xs text-slate-500">
            These are curated practice questions,
            not verified previous-year examination
            questions. No AI credits are required.
          </p>

        </div>
      )}

      {session && question && !result && (
        <div className="space-y-5">

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">

            <div className="flex flex-wrap justify-between gap-3">

              <div>
                <h2 className="font-semibold text-white">
                  {session.chapterTitle}
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  {answeredCount}/{session.questionCount}
                  {" "}answered
                </p>
              </div>

              <span className="text-sm text-slate-400">
                {session.maximumMarks} marks
              </span>

            </div>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">

              <div
                className="h-full rounded-full bg-violet-500 transition-all"
                style={{
                  width:
                    `${answeredCount / session.questionCount * 100}%`,
                }}
              />

            </div>

            <div className="mt-5 flex flex-wrap gap-2">

              {session.questions.map((item, index) => {
                const value = answers[item.questionId];

                const answered =
                  value !== undefined &&
                  value !== null &&
                  value !== "";

                return (
                  <button
                    key={item.questionId}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setQuestionIndex(index)
                    }
                    className={`h-10 w-10 rounded-lg border text-sm ${
                      questionIndex === index
                        ? "border-violet-400 bg-violet-600 text-white"
                        : answered
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : "border-slate-700 bg-slate-950 text-slate-400"
                    }`}
                  >
                    {index + 1}
                  </button>
                );
              })}

            </div>

          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">

            <div className="mb-5 flex flex-wrap items-center gap-3 text-xs">

              <span className="rounded-lg bg-violet-500/10 px-3 py-2 text-violet-300">
                Question {questionIndex + 1}
              </span>

              <span className="rounded-lg bg-slate-800 px-3 py-2 capitalize text-slate-300">
                {question.difficulty}
              </span>

              <span className="text-slate-400">
                {question.maximumMarks} marks
              </span>

            </div>

            <p className="text-lg font-medium leading-relaxed text-white">
              {question.prompt}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Concept: {question.concept}
            </p>

            {question.type === "multiple_choice" ? (

              <div className="mt-6 space-y-3">

                {question.options.map(option => (
                  <button
                    type="button"
                    key={option.optionId}
                    disabled={busy}
                    onClick={() =>
                      updateAnswer(
                        question.questionId,
                        option.optionId
                      )
                    }
                    className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left ${
                      answers[question.questionId] ===
                      option.optionId
                        ? "border-violet-500 bg-violet-500/10 text-white"
                        : "border-slate-700 bg-slate-950/40 text-slate-300 hover:border-slate-500"
                    }`}
                  >

                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 font-medium">
                      {option.optionId}
                    </span>

                    {option.text}

                  </button>
                ))}

              </div>

            ) : (

              <div className="mt-6">

                <label
                  htmlFor="numerical-answer"
                  className="text-sm text-slate-400"
                >
                  Enter your numerical answer
                </label>

                <div className="mt-2 flex items-center gap-3">

                  <input
                    id="numerical-answer"
                    type="number"
                    step="any"
                    disabled={busy}
                    value={
                      answers[question.questionId]
                        ?? ""
                    }
                    onChange={event =>
                      updateAnswer(
                        question.questionId,
                        event.target.value === ""
                          ? null
                          : event.target.value
                      )
                    }
                    placeholder="Enter value"
                    className="w-full max-w-xs rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-violet-500"
                  />

                  <span className="text-sm text-slate-400">
                    {question.unit}
                  </span>

                </div>

              </div>

            )}

            <div className="mt-6 flex flex-wrap gap-3">

              <button
                type="button"
                disabled={
                  busy ||
                  Boolean(currentAssistance?.hint)
                }
                onClick={() => reveal("hint")}
                className="flex items-center gap-2 rounded-xl border border-amber-500/30 px-4 py-2.5 text-sm text-amber-300 hover:bg-amber-500/10 disabled:opacity-50"
              >
                <Lightbulb className="h-4 w-4" />
                Get hint
              </button>

              <button
                type="button"
                disabled={
                  busy ||
                  Boolean(currentAssistance?.solution)
                }
                onClick={() => reveal("solution")}
                className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
              >
                <Eye className="h-4 w-4" />
                Reveal solution
              </button>

            </div>

            <p className="mt-3 text-xs text-slate-500">
              Assistance level:
              {" "}
              {currentAssistance?.level ?? "independent"}
            </p>

            {currentAssistance?.hint && (
              <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm leading-relaxed text-amber-200">
                {currentAssistance.hint}
              </div>
            )}

            {currentAssistance?.solution && (
              <div className="mt-4 rounded-xl border border-violet-500/20 bg-violet-500/5 p-4 text-sm leading-relaxed text-violet-200">

                <p className="font-medium">
                  Expected answer:
                  {" "}
                  {currentAssistance.expectedAnswer}
                </p>

                <p className="mt-2">
                  {currentAssistance.solution}
                </p>

              </div>
            )}

          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">

            <button
              type="button"
              disabled={busy || questionIndex === 0}
              onClick={() =>
                setQuestionIndex(index => index - 1)
              }
              className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm text-slate-300 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>

            <div className="flex flex-wrap gap-3">

              {questionIndex < session.questions.length - 1 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    setQuestionIndex(index => index + 1)
                  }
                  className="flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-3 text-sm text-white"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={submit}
                className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {busy && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}

                Submit assessment
              </button>

            </div>

          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  "Discard this unfinished assessment?"
                )
              ) {
                restart();
              }
            }}
            className="text-sm text-slate-500 hover:text-red-400"
          >
            Discard assessment
          </button>

        </div>
      )}

      {storageNotice && (
  <div
    role="alert"
    className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-300"
  >
    {storageNotice}
  </div>
)}

{result && (
  <div className="space-y-4">

    {assessmentSaved && (
      <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-300">

        <CheckCircle2 className="h-5 w-5 shrink-0" />

        <div>
          <p className="font-medium">
            Assessment saved successfully
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Saved to {studentName || "student"}'s
            assessment history.
            Available for future progress analysis
            and study plan revision.
          </p>
        </div>

      </div>
    )}

    <PracticeResults
      result={result}
      onRestart={restart}
    />

  </div>
)}

    </div>
  );
}
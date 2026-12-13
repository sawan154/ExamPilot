import { randomUUID } from "node:crypto";
import { z } from "zod";

import {
  getPracticeQuestions,
  QUESTION_BANK_VERSION,
} from "./question-bank.ts";

import {
  toPublicQuestion,
  studentAnswerSchema,
  type Assistance,
  type PracticeQuestion,
} from "./question-schema.ts";

import {
  evaluateObjectiveAssessment,
} from "./objective-grader.ts";

const SESSION_TTL = 2 * 60 * 60 * 1000;
const MAX_SESSIONS = 500;

export const startAssessmentSchema = z.object({
  chapterId: z.string().trim().min(1),

  previousMastery:
    z.number().min(0).max(1).nullable().default(null),
});

export const assistanceRequestSchema = z.object({
  assessmentId: z.string().uuid(),

  questionId: z.string().min(1),

  kind: z.enum(["hint", "solution"]),
});

export const assessmentSubmissionSchema = z.object({
  assessmentId: z.string().uuid(),

  answers: z.array(
    studentAnswerSchema.omit({
      assistance: true,
    })
  ).min(1).max(30),
});

type AssessmentResult =
  ReturnType<typeof evaluateObjectiveAssessment>;

type SavedResult = AssessmentResult & {
  assessmentId: string;
  assessedAt: string;
  bankVersion: string;
  source: "curated_demo";
};

type AssessmentSession = {
  assessmentId: string;
  chapterId: string;
  chapterTitle: string;
  previousMastery: number | null;
  questions: PracticeQuestion[];
  assistance: Record<string, Assistance>;
  createdAt: number;
  expiresAt: number;
  result: SavedResult | null;
};

const shared = globalThis as typeof globalThis & {
  __examPilotAssessmentSessions?: Map<
    string,
    AssessmentSession
  >;
};

const sessions =
  shared.__examPilotAssessmentSessions ??=
    new Map<string, AssessmentSession>();

const assistanceWeights = {
  independent: 0,
  hint: 1,
  solution: 2,
};

export class PracticeSessionError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "PracticeSessionError";
  }
}

function removeExpiredSessions() {
  const now = Date.now();

  for (const [id, session] of sessions) {
    if (session.expiresAt <= now) {
      sessions.delete(id);
    }
  }
}

function requireSession(
  assessmentId: string
): AssessmentSession {
  removeExpiredSessions();

  const session = sessions.get(assessmentId);

  if (!session) {
    throw new PracticeSessionError(
      "Assessment session was not found or has expired.",
      404
    );
  }

  return session;
}

export function startAssessment(
  rawInput: z.input<typeof startAssessmentSchema>
) {
  const input = startAssessmentSchema.parse(rawInput);

  removeExpiredSessions();

  const questions =
    getPracticeQuestions(input.chapterId);

  if (questions.length === 0) {
    throw new PracticeSessionError(
      "No curated questions are available for this chapter.",
      404
    );
  }

  if (sessions.size >= MAX_SESSIONS) {
    throw new PracticeSessionError(
      "Assessment session capacity reached.",
      503
    );
  }

  const now = Date.now();

  const session: AssessmentSession = {
    assessmentId: randomUUID(),

    chapterId: input.chapterId,

    chapterTitle: questions[0].chapterTitle,

    previousMastery: input.previousMastery,

    questions,

    assistance: Object.fromEntries(
      questions.map(question => [
        question.questionId,
        "independent" as const,
      ])
    ),

    createdAt: now,

    expiresAt: now + SESSION_TTL,

    result: null,
  };

  sessions.set(session.assessmentId, session);

  return {
    assessmentId: session.assessmentId,

    chapterId: session.chapterId,

    chapterTitle: session.chapterTitle,

    previousMastery: session.previousMastery,

    questions: questions.map(toPublicQuestion),

    questionCount: questions.length,

    maximumMarks: questions.reduce(
      (sum, question) =>
        sum + question.maximumMarks,
      0
    ),

    createdAt: new Date(now).toISOString(),

    expiresAt:
      new Date(session.expiresAt).toISOString(),

    bankVersion: QUESTION_BANK_VERSION,

    source: "curated_demo" as const,

    requiresAI: false,
  };
}

export function revealAssistance(
  rawInput: z.input<typeof assistanceRequestSchema>
) {
  const input =
    assistanceRequestSchema.parse(rawInput);

  const session =
    requireSession(input.assessmentId);

  if (session.result) {
    throw new PracticeSessionError(
      "This assessment has already been submitted.",
      409
    );
  }

  const question = session.questions.find(
    item => item.questionId === input.questionId
  );

  if (!question) {
    throw new PracticeSessionError(
      "Question does not belong to this assessment.",
      404
    );
  }

  const previous =
    session.assistance[question.questionId];

  if (
    assistanceWeights[input.kind] >
    assistanceWeights[previous]
  ) {
    session.assistance[question.questionId] =
      input.kind;
  }

  const content =
    input.kind === "hint"
      ? question.hint
      : question.explanation;

  const expectedAnswer =
    question.type === "multiple_choice"
      ? question.options.find(
          option =>
            option.optionId === question.correctOptionId
        )?.text
      : `${question.correctValue} ${question.unit}`.trim();

  return {
    assessmentId: session.assessmentId,

    questionId: question.questionId,

    kind: input.kind,

    assistance:
      session.assistance[question.questionId],

    content,

    ...(input.kind === "solution"
      ? { expectedAnswer }
      : {}),

    assistanceCannotBeReset: true,
  };
}

export function submitAssessment(
  rawInput: z.input<typeof assessmentSubmissionSchema>
) {
  const input =
    assessmentSubmissionSchema.parse(rawInput);

  const session =
    requireSession(input.assessmentId);

  if (session.result) {
    return {
      ...structuredClone(session.result),
      duplicate: true,
    };
  }

  const answers = input.answers.map(answer => ({
    questionId: answer.questionId,

    answer: answer.answer,

    assistance:
      session.assistance[answer.questionId]
        ?? "independent",
  }));

  let evaluation: AssessmentResult;

  try {
    evaluation = evaluateObjectiveAssessment({
      chapterId: session.chapterId,

      chapterTitle: session.chapterTitle,

      previousMastery: session.previousMastery,

      questions: session.questions,

      answers,
    });
  } catch (error) {
    throw new PracticeSessionError(
      error instanceof Error
        ? error.message
        : "Invalid assessment submission.",
      400
    );
  }

  session.result = {
    ...evaluation,

    assessmentId: session.assessmentId,

    assessedAt: new Date().toISOString(),

    bankVersion: QUESTION_BANK_VERSION,

    source: "curated_demo",
  };

  return {
    ...structuredClone(session.result),

    duplicate: false,
  };
}
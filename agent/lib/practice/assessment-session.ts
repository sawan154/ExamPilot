import { Redis } from "@upstash/redis";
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

function createAssessment(
  rawInput: z.input<typeof startAssessmentSchema>
) {
  const input = startAssessmentSchema.parse(rawInput);

  const questions =
    getPracticeQuestions(input.chapterId);

  if (questions.length === 0) {
    throw new PracticeSessionError(
      "No curated questions are available for this chapter.",
      404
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

  return session;
}

function publicAssessment(session: AssessmentSession) {
  const questions = session.questions;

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

    createdAt: new Date(session.createdAt).toISOString(),

    expiresAt:
      new Date(session.expiresAt).toISOString(),

    bankVersion: QUESTION_BANK_VERSION,

    source: "curated_demo" as const,

    requiresAI: false,
  };
}

export function startAssessment(raw: z.input<typeof startAssessmentSchema>) {
  removeExpiredSessions();
  const session = createAssessment(raw);
  if (sessions.size >= MAX_SESSIONS) {
    throw new PracticeSessionError(
      "Assessment session capacity reached.",
      503
    );
  }
  sessions.set(session.assessmentId, session);
  return publicAssessment(session);
}

export function revealAssistance(
  rawInput: z.input<typeof assistanceRequestSchema>
) {
  const input =
    assistanceRequestSchema.parse(rawInput);

  const session =
    requireSession(input.assessmentId);
  return applyAssistance(session, input);
}

function applyAssistance(
  session: AssessmentSession,
  input: z.infer<typeof assistanceRequestSchema>
) {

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
  return applySubmission(session, input);
}

function applySubmission(
  session: AssessmentSession,
  input: z.infer<typeof assessmentSubmissionSchema>
) {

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

// REST credentials are read only by the server. Never fall back after a Redis failure.
let redisClient: Redis | undefined;

function unavailable() {
  return new PracticeSessionError("Practice storage is unavailable. Please retry.", 503);
}

function storage() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url && !token && !process.env.VERCEL &&
      process.env.NODE_ENV !== "production") return null;
  if (!url || !token || !url.startsWith("https://")) throw unavailable();
  return redisClient ??= new Redis({ url, token, automaticDeserialization: false });
}

const prefix = "exam-pilot:{practice-" +
  (process.env.VERCEL_ENV || "local") + "}:v1:";

const insertScript = [
  "redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[1])",
  "if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end",
  "if redis.call('ZCARD', KEYS[2]) >= tonumber(ARGV[2]) then return -1 end",
  "redis.call('SET', KEYS[1], ARGV[3], 'PX', ARGV[4])",
  "redis.call('ZADD', KEYS[2], ARGV[5], KEYS[1])",
  "redis.call('PEXPIRE', KEYS[2], ARGV[4])",
  "return 1"
].join("\n");

// A concurrent hint or submission invalidates this snapshot. Retry with the winner.
const updateScript = [
  "local current = redis.call('GET', KEYS[1])",
  "if not current then return -1 end",
  "if current ~= ARGV[1] then return 0 end",
  "local ttl = redis.call('PTTL', KEYS[1])",
  "if ttl <= 0 then return -1 end",
  "redis.call('SET', KEYS[1], ARGV[2], 'PX', ttl)",
  "return 1"
].join("\n");

async function command<T>(run: () => Promise<T>) {
  try { return await run(); }
  catch { throw unavailable(); }
}

export async function startStoredAssessment(raw: z.input<typeof startAssessmentSchema>) {
  const db = storage();
  if (!db) return startAssessment(raw);
  const session = createAssessment(raw);
  const status = Number(await command(() => db.eval(insertScript,
    [prefix + session.assessmentId, prefix + "active"],
    [session.createdAt, MAX_SESSIONS, JSON.stringify(session), SESSION_TTL, session.expiresAt]
  )));
  if (status === -1) throw new PracticeSessionError("Assessment session capacity reached.", 503);
  if (status !== 1) throw unavailable();
  return publicAssessment(session);
}

function expired() {
  return new PracticeSessionError("Assessment session was not found or has expired.", 404);
}

async function changeStored<T>(db: Redis, id: string, apply: (s: AssessmentSession) => T) {
  const key = prefix + id;
  for (let attempt = 0; attempt < 6; attempt++) {
    const raw = await command(() => db.get<string>(key));
    if (raw === null) throw expired();
    let session: AssessmentSession;
    try { session = JSON.parse(raw); } catch { throw unavailable(); }
    if (!session || session.assessmentId !== id || !Number.isFinite(session.expiresAt)) {
      throw unavailable();
    }
    if (session.expiresAt <= Date.now()) throw expired();
    const result = apply(session);
    const next = JSON.stringify(session);
    if (next === raw) return result;
    const status = Number(await command(() => db.eval(updateScript, [key], [raw, next])));
    if (status === 1) return result;
    if (status === -1) throw expired();
    if (status !== 0) throw unavailable();
  }
  throw new PracticeSessionError("Concurrent assessment update. Please retry.", 409);
}

export async function revealStoredAssistance(raw: z.input<typeof assistanceRequestSchema>) {
  const db = storage();
  if (!db) return revealAssistance(raw);
  const input = assistanceRequestSchema.parse(raw);
  return changeStored(db, input.assessmentId, s => applyAssistance(s, input));
}

export async function submitStoredAssessment(raw: z.input<typeof assessmentSubmissionSchema>) {
  const db = storage();
  if (!db) return submitAssessment(raw);
  const input = assessmentSubmissionSchema.parse(raw);
  return changeStored(db, input.assessmentId, s => applySubmission(s, input));
}


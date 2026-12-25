import { studyStorage } from "../exam-pilot/study-sync";
import { z } from "zod";

import type {
  PracticeResult,
} from "./practice-types";

const STORAGE_PREFIX =
  "exam-pilot.practice.history.v1:";

const MAX_ASSESSMENTS = 100;

const MAX_STORAGE_BYTES = 1024 * 1024;

const scoreSchema = z.number().min(0).max(1);

const assessmentSchema = z.object({
  assessmentId: z.string().min(1),

  chapterId: z.string().min(1),

  chapterTitle: z.string().min(1),

  totalQuestions: z.number().int().positive(),

  totalMarks: z.number().positive(),

  awardedMarks: z.number().nonnegative(),

  rawAccuracy: scoreSchema,

  assessmentScore: scoreSchema,

  previousMastery: scoreSchema.nullable(),

  updatedMastery: scoreSchema,

  evidenceConfidence: scoreSchema,

  independentRatio: scoreSchema,

  demonstratedMastery: z.boolean(),

  replanRecommended: z.boolean(),

  remediationEstimateMinutes:
    z.number().int().nonnegative(),

  recommendedAction: z.string(),

  weakConcepts: z.array(
    z.object({
      concept: z.string(),
      evidenceScore: scoreSchema,
      questionCount: z.number().int().positive(),
    })
  ),

  recordedAt: z.iso.datetime(),

  source: z.literal("curated_demo"),
}).superRefine((record, ctx) => {
  if (record.awardedMarks > record.totalMarks) {
    ctx.addIssue({
      code: "custom",
      path: ["awardedMarks"],
      message: "Awarded marks exceed maximum marks.",
    });
  }

  if (
    Math.abs(
      record.rawAccuracy -
      record.awardedMarks / record.totalMarks
    ) > 0.001
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["rawAccuracy"],
      message: "Assessment accuracy mismatch.",
    });
  }
});

const historySchema = z.object({
  schemaVersion: z.literal(1),

  profileKey: z.string().min(1),

  assessments:
    z.array(assessmentSchema).max(MAX_ASSESSMENTS),

  updatedAt: z.iso.datetime(),
});

export type SavedAssessment = z.infer<
  typeof assessmentSchema
>;

export type AssessmentHistory = z.infer<
  typeof historySchema
>;

function storageKey(profileKey: string) {
  return STORAGE_PREFIX +
    encodeURIComponent(profileKey);
}

function now() {
  return new Date().toISOString();
}

function validateHistory(
  value: unknown,
  profileKey: string
): AssessmentHistory {
  const history = historySchema.parse(value);

  if (history.profileKey !== profileKey) {
    throw new Error(
      "Assessment history profile mismatch."
    );
  }

  const ids = new Set<string>();

  for (const assessment of history.assessments) {
    if (ids.has(assessment.assessmentId)) {
      throw new Error(
        "Duplicate saved assessment identifier."
      );
    }

    ids.add(assessment.assessmentId);
  }

  return history;
}

export function loadAssessmentHistory(
  profileKey: string
): AssessmentHistory {
  const raw = studyStorage.getItem(
    storageKey(profileKey)
  );

  if (!raw) {
    return {
      schemaVersion: 1,
      profileKey,
      assessments: [],
      updatedAt: now(),
    };
  }

  return validateHistory(
    JSON.parse(raw),
    profileKey
  );
}

function writeHistory(
  history: AssessmentHistory
): AssessmentHistory {
  const validated = validateHistory(
    history,
    history.profileKey
  );

  const serialized = JSON.stringify(validated);

  const bytes = new TextEncoder()
    .encode(serialized).byteLength;

  if (bytes > MAX_STORAGE_BYTES) {
    throw new Error(
      "Assessment history storage limit exceeded."
    );
  }

  studyStorage.setItem(
    storageKey(history.profileKey),
    serialized
  );

  return validated;
}

export function saveAssessment(
  profileKey: string,
  assessmentId: string,
  result: PracticeResult
): SavedAssessment {
  const history = loadAssessmentHistory(
    profileKey
  );

  const existing = history.assessments.find(
    item => item.assessmentId === assessmentId
  );

  const assessment = assessmentSchema.parse({
    assessmentId,

    chapterId: result.chapterId,

    chapterTitle: result.chapterTitle,

    totalQuestions: result.totalQuestions,

    totalMarks: result.totalMarks,

    awardedMarks: result.awardedMarks,

    rawAccuracy: result.rawAccuracy,

    assessmentScore: result.assessmentScore,

    previousMastery: result.previousMastery,

    updatedMastery: result.updatedMastery,

    evidenceConfidence:
      result.evidenceConfidence,

    independentRatio:
      result.independentRatio,

    demonstratedMastery:
      result.demonstratedMastery,

    replanRecommended:
      result.replanRecommended,

    remediationEstimateMinutes:
      result.remediationEstimateMinutes,

    recommendedAction:
      result.recommendedAction,

    weakConcepts: result.weakConcepts,

    recordedAt: existing?.recordedAt ?? now(),

    source: "curated_demo",
  });

  if (existing) {
    if (
      JSON.stringify(existing) !==
      JSON.stringify(assessment)
    ) {
      throw new Error(
        "Conflicting result for an existing assessment."
      );
    }

    return existing;
  }

  const assessments = [
    ...history.assessments,
    assessment,
  ].slice(-MAX_ASSESSMENTS);

  writeHistory({
    ...history,
    assessments,
    updatedAt: now(),
  });

  return assessment;
}

export function getAssessmentHistory(
  profileKey: string
): SavedAssessment[] {
  return [
    ...loadAssessmentHistory(profileKey).assessments,
  ].reverse();
}

export function getChapterAssessments(
  profileKey: string,
  chapterId: string
): SavedAssessment[] {
  return getAssessmentHistory(profileKey)
    .filter(item => item.chapterId === chapterId);
}

export function getLatestChapterAssessment(
  profileKey: string,
  chapterId: string
): SavedAssessment | null {
  return getChapterAssessments(
    profileKey,
    chapterId
  )[0] ?? null;
}

export function getLatestAssessmentsByChapter(
  profileKey: string
): SavedAssessment[] {
  const latest = new Map<
    string,
    SavedAssessment
  >();

  for (const assessment of getAssessmentHistory(
    profileKey
  )) {
    if (!latest.has(assessment.chapterId)) {
      latest.set(
        assessment.chapterId,
        assessment
      );
    }
  }

  return [...latest.values()];
}
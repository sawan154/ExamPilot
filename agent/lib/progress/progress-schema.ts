import { z } from "zod";

const nonEmpty = z.string().trim().min(1);

export const progressEventSchema = z.object({
  eventId: nonEmpty.max(128),

  chapterId: nonEmpty,

  chapterTitle: nonEmpty,

  kind: z.enum([
    "study",
    "practice",
    "revision",
    "diagnostic",
    "material_recovery",
    "syllabus_verification",
  ]),

  completedMinutes: z.number()
    .int()
    .positive()
    .max(1440),

  completedAt: z.iso.datetime({
    offset: true,
  }),

  confirmation: z.enum([
    "student_report",
    "observed_completion",
  ]),

  notes: z.string().max(2000).default(""),
});

export const masteryRecordSchema = z.object({
  assessmentId: nonEmpty.max(128),

  chapterId: nonEmpty,

  chapterTitle: nonEmpty,

  updatedMastery: z.number().min(0).max(1),

  evidenceConfidence: z.number().min(0).max(1),

  assessmentScore: z.number().min(0).max(1),

  weakConcepts: z.array(nonEmpty).max(100),

  additionalPracticeMinutes: z.number()
    .int()
    .nonnegative()
    .max(1440),

  assessedAt: z.iso.datetime({
    offset: true,
  }),
});

export const progressLedgerSchema = z.object({
  version: z.literal(1),

  events: z.array(progressEventSchema),

  assessments: z.array(masteryRecordSchema),
});

export type ProgressEvent =
  z.infer<typeof progressEventSchema>;

export type MasteryRecord =
  z.infer<typeof masteryRecordSchema>;

export type ProgressLedger =
  z.infer<typeof progressLedgerSchema>;
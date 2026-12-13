import { z } from "zod";

import {
  evidenceInputSchema,
} from "../evidence/evidence-schema.ts";

const nonEmpty = z.string().trim().min(1);

const sourceReferenceSchema = z.object({
  sourceReference: nonEmpty,

  documentId: z.string()
    .regex(/^[a-f0-9]{64}$/)
    .nullable(),

  pageNumber: z.number()
    .int()
    .positive()
    .nullable(),
});

export const materialAuditInputSchema = z.object({
  examContext: nonEmpty,

  auditTask: nonEmpty,

  suppliedContent: z.string()
    .trim()
    .min(1)
    .max(40_000),
});

export const materialAuditOutputSchema = z.object({
  summary: nonEmpty,

  syllabusTopics: z.array(
    z.object({
      unitLabel: nonEmpty,

      title: nonEmpty,

      aliases: z.array(nonEmpty),

      source: sourceReferenceSchema,
    })
  ).max(100),

  studentTopics: z.array(
    z.object({
      title: nonEmpty,

      concepts: z.array(nonEmpty),

      materialStatus: z.enum([
        "complete",
        "partial",
        "missing",
        "unreadable",
        "unknown",
      ]),

      source: sourceReferenceSchema,
    })
  ).max(100),

  historicalQuestions: z.array(
    z.object({
      year: z.number()
        .int()
        .min(1900)
        .max(2100),

      questionReference: nonEmpty,

      topic: nonEmpty,

      marks: z.number()
        .positive()
        .nullable(),

      questionType: z.enum([
        "compulsory",
        "optional",
        "unknown",
      ]),

      source: sourceReferenceSchema,
    })
  ).max(100),

  materialGaps: z.array(
    z.object({
      topic: nonEmpty,

      status: z.enum([
        "partial",
        "missing",
        "unreadable",
        "unknown",
      ]),

      reason: nonEmpty,

      recommendedAction: nonEmpty,
    })
  ).max(100),

  potentialConflicts: z.array(
    z.object({
      subject: nonEmpty,

      competingClaims: z.array(nonEmpty).min(2),

      sourceReferences: z.array(nonEmpty).min(1),

      recommendedAction: nonEmpty,
    })
  ).max(50),

  proposedEvidence: z.array(
    evidenceInputSchema
  ).max(25),

  clarificationRequests: z.array(nonEmpty),

  limitations: z.array(nonEmpty),
});

export type MaterialAuditInput =
  z.input<typeof materialAuditInputSchema>;

export type MaterialAuditOutput =
  z.infer<typeof materialAuditOutputSchema>;
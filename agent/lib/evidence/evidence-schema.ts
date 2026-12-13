
import { z } from "zod";

export const sourceTypeSchema = z.enum([
  "official_syllabus",
  "past_paper",
  "teacher_material",
  "student_notes",
  "handwritten_image",
  "student_self_report",
  "class_message",
  "quiz_result",
  "system_observation",
  "external_reference",
]);

export const evidenceCategorySchema = z.enum([
  "syllabus_membership",
  "exam_appearance",
  "exam_marks",
  "material_availability",
  "material_quality",
  "academic_content",
  "student_mastery",
  "time_commitment",
  "exam_requirement",
  "other",
]);

export const verificationStatusSchema = z.enum([
  "unverified",
  "provisional",
  "verified",
  "disputed",
  "rejected",
]);

export const extractionMethodSchema = z.enum([
  "direct_text",
  "visual_interpretation",
  "student_report",
  "deterministic_calculation",
  "inference",
  "manual_verification",
]);

export const evidenceSourceSchema = z.object({
  sourceType: sourceTypeSchema,

  sourceName: z.string().trim().min(1),

  documentId: z.string().min(1).optional(),

  pageNumber: z.number().int().positive().optional(),

  imageRegion: z.string().min(1).optional(),

  sourceReference: z.string().trim().min(1),

  originalExcerpt: z.string().max(10000).optional(),
});

export const evidenceInputSchema = z.object({
  category: evidenceCategorySchema,

  subject: z.string().trim().min(1),

  predicate: z.string().trim().min(1),

  value: z.union([
    z.string().trim().min(1),
    z.number(),
    z.boolean(),
  ]),

  context: z.string().trim().min(1).default("general"),

  source: evidenceSourceSchema,

  extractionMethod: extractionMethodSchema,

  confidence: z.number().min(0).max(1),

  verificationStatus:
    verificationStatusSchema.default("unverified"),

  verificationBasis:
    z.string().trim().min(1).optional(),

  notes: z.array(z.string()).default([]),
}).superRefine((evidence, ctx) => {
  if (
    evidence.verificationStatus === "verified" &&
    !evidence.verificationBasis
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["verificationBasis"],
      message:
        "Verified evidence requires a verification basis.",
    });
  }

  if (
    evidence.extractionMethod === "inference" &&
    evidence.verificationStatus === "verified"
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["verificationStatus"],
      message:
        "Inference cannot be directly recorded as verified evidence.",
    });
  }

  if (
    evidence.source.sourceType === "class_message" &&
    evidence.verificationStatus === "verified"
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["verificationStatus"],
      message:
        "Class messages alone cannot establish verified evidence.",
    });
  }
});

export const evidenceRecordSchema = z.object({
  evidenceId: z.string().min(1),

  claimKey: z.string().min(1),

  fingerprint: z.string().min(1),

  evidence: evidenceInputSchema,

  createdAt: z.iso.datetime(),
});

export const evidenceLedgerSchema = z.object({
  version: z.literal(1),

  records: z.array(evidenceRecordSchema),
});

export type EvidenceInput =
  z.infer<typeof evidenceInputSchema>;

export type EvidenceRecord =
  z.infer<typeof evidenceRecordSchema>;

export type EvidenceLedger =
  z.infer<typeof evidenceLedgerSchema>;

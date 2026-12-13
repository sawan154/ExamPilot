import { z } from "zod";

export const commitmentCategories = [
  "academic",
  "personal",
  "sleep",
  "meal",
  "travel",
  "break",
  "other",
] as const;

export const studentCommitmentSchema = z.object({
  name: z.string().trim().min(1).max(200),

  start: z.iso.datetime({
    offset: true,
  }),

  end: z.iso.datetime({
    offset: true,
  }),

  category: z.enum(commitmentCategories),
});

export const studentProfileSchema = z.object({
  studentName: z.string().trim().min(1).max(100),

  subject: z.string().trim().min(1).max(200),

  currentTime: z.iso.datetime({
    offset: true,
  }),

  examTime: z.iso.datetime({
    offset: true,
  }),

  internalObtained: z.number().finite().nonnegative(),

  internalMaximum: z.number().finite().nonnegative(),

  externalMaximum: z.number().finite().positive(),

  passingTotal: z.number().finite().nonnegative(),

  targetTotal: z.number().finite().nonnegative(),

  externalPassingMinimum: z
    .number()
    .finite()
    .nonnegative()
    .optional(),

  additionalBufferMinutes: z
    .number()
    .int()
    .nonnegative()
    .max(10080),

  commitments: z
    .array(studentCommitmentSchema)
    .max(200),
});

export type StudentProfile = z.infer<
  typeof studentProfileSchema
>;

export type StudentCommitment = z.infer<
  typeof studentCommitmentSchema
>;

export type CommitmentCategory =
  (typeof commitmentCategories)[number];

export const PROFILE_STORAGE_KEY =
  "exam-pilot.student-profile.v1";
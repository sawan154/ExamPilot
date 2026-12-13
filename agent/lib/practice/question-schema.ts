import { z } from "zod";

export const difficultySchema = z.enum([
  "basic",
  "intermediate",
  "advanced",
]);

export const assistanceSchema = z.enum([
  "independent",
  "hint",
  "solution",
]);

const baseQuestionSchema = z.object({
  questionId: z.string().trim().min(1).max(128),

  chapterId: z.string().trim().min(1),

  chapterTitle: z.string().trim().min(1),

  concept: z.string().trim().min(1),

  difficulty: difficultySchema,

  prompt: z.string().trim().min(1),

  maximumMarks: z.number().positive().max(100),

  hint: z.string().trim().min(1),

  explanation: z.string().trim().min(1),

  source: z.object({
    kind: z.enum([
      "curated_demo",
      "verified_material",
      "ai_generated",
    ]),

    reference: z.string().trim().min(1),
  }),
});

const optionSchema = z.object({
  optionId: z.string().min(1),
  text: z.string().trim().min(1),
});

export const multipleChoiceQuestionSchema =
  baseQuestionSchema.extend({
    type: z.literal("multiple_choice"),

    options: z.array(optionSchema).min(2).max(6),

    correctOptionId: z.string().min(1),
  });

export const numericalQuestionSchema =
  baseQuestionSchema.extend({
    type: z.literal("numerical"),

    correctValue: z.number().finite(),

    absoluteTolerance:
      z.number().finite().nonnegative().default(0),

    relativeTolerance:
      z.number().min(0).max(1).default(0),

    unit: z.string().default(""),
  });

export const practiceQuestionSchema =
  z.discriminatedUnion("type", [
    multipleChoiceQuestionSchema,
    numericalQuestionSchema,
  ]).superRefine((question, ctx) => {
    if (question.type === "multiple_choice") {
      const ids = question.options.map(
        option => option.optionId
      );

      if (new Set(ids).size !== ids.length) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "Duplicate option IDs.",
        });
      }

      if (!ids.includes(question.correctOptionId)) {
        ctx.addIssue({
          code: "custom",
          path: ["correctOptionId"],
          message: "Correct option does not exist.",
        });
      }
    }
  });

export const questionBankSchema =
  z.array(practiceQuestionSchema)
    .min(1)
    .superRefine((questions, ctx) => {
      const ids = new Set<string>();

      questions.forEach((question, index) => {
        if (ids.has(question.questionId)) {
          ctx.addIssue({
            code: "custom",
            path: [index, "questionId"],
            message: "Duplicate question ID.",
          });
        }

        ids.add(question.questionId);
      });
    });

export const studentAnswerSchema = z.object({
  questionId: z.string().min(1),

  answer: z.union([
    z.string().max(500),
    z.number().finite(),
    z.null(),
  ]),

  assistance: assistanceSchema,
});

export const practiceSubmissionSchema = z.object({
  assessmentId: z.string().trim().min(1).max(128),

  chapterId: z.string().trim().min(1),

  previousMastery:
    z.number().min(0).max(1).nullable(),

  answers: z.array(studentAnswerSchema)
    .min(1)
    .max(30),
}).superRefine((submission, ctx) => {
  const ids = new Set<string>();

  submission.answers.forEach((answer, index) => {
    if (ids.has(answer.questionId)) {
      ctx.addIssue({
        code: "custom",
        path: ["answers", index, "questionId"],
        message: "Duplicate submitted answer.",
      });
    }

    ids.add(answer.questionId);
  });
});

export type PracticeQuestion =
  z.infer<typeof practiceQuestionSchema>;

export type StudentAnswer =
  z.infer<typeof studentAnswerSchema>;

export type PracticeSubmission =
  z.infer<typeof practiceSubmissionSchema>;

export type Assistance =
  z.infer<typeof assistanceSchema>;

export function toPublicQuestion(
  question: PracticeQuestion
) {
  const common = {
    questionId: question.questionId,
    chapterId: question.chapterId,
    chapterTitle: question.chapterTitle,
    concept: question.concept,
    difficulty: question.difficulty,
    prompt: question.prompt,
    maximumMarks: question.maximumMarks,
    source: question.source,
  };

  if (question.type === "multiple_choice") {
    return {
      ...common,
      type: "multiple_choice" as const,
      options: question.options,
    };
  }

  return {
    ...common,
    type: "numerical" as const,
    unit: question.unit,
  };
}

export type PublicQuestion =
  ReturnType<typeof toPublicQuestion>;
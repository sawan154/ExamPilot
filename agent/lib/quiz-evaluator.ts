
import { z } from "zod";

const normalized = z.number().min(0).max(1);

const questionSchema = z.object({
  questionId: z.string().min(1),

  concept: z.string().min(1),

  difficulty: z.enum([
    "basic",
    "intermediate",
    "advanced",
  ]),

  maximumMarks: z.number().positive(),

  awardedMarks: z.number().nonnegative(),

  assistance: z.enum([
    "independent",
    "hint",
    "solution",
  ]),

  gradingMethod: z.enum([
    "objective",
    "rubric",
  ]),

  feedback: z.string().min(1),
  unanswered: z.boolean().optional(),
});

export const quizInputSchema = z.object({
  chapterId: z.string().min(1),

  chapterTitle: z.string().min(1),

  previousMastery: normalized.nullable(),

  questions: z.array(questionSchema).min(1),
});

export type QuizInput = z.infer<
  typeof quizInputSchema
>;

const difficultyWeights = {
  basic: 1,
  intermediate: 2,
  advanced: 3,
};

const assistanceWeights = {
  independent: 1,
  hint: 0.6,
  solution: 0.2,
};

function round(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function evaluateQuiz(rawInput: QuizInput) {
  const input = quizInputSchema.parse(rawInput);

  const ids = new Set<string>();

  let totalMarks = 0;
  let awardedMarks = 0;
  let weightedScore = 0;
  let totalWeight = 0;
  let independentCount = 0;
  let independentCorrectCount = 0;
  let rubricCount = 0;
  let attemptedCount = 0;
let unansweredCount = 0;

  const warnings: string[] = [];

  const conceptResults = new Map<
    string,
    {
      score: number;
      weight: number;
      questions: number;
    }
  >();

  const questionResults = input.questions.map(
    (question) => {
      if (ids.has(question.questionId)) {
        throw new Error(
          `Duplicate question ID: ${question.questionId}`
        );
      }

      ids.add(question.questionId);

      if (
        question.awardedMarks >
        question.maximumMarks
      ) {
        throw new Error(
          `Awarded marks exceed maximum: ${question.questionId}`
        );
      }

      const correctness =
        question.awardedMarks /
        question.maximumMarks;

      const difficultyWeight =
        difficultyWeights[question.difficulty];

      const assistanceWeight =
        assistanceWeights[question.assistance];

      const evidenceScore =
        correctness * assistanceWeight;

      totalMarks += question.maximumMarks;
      awardedMarks += question.awardedMarks;
      if (question.unanswered === true) {
  unansweredCount++;

  if (question.awardedMarks !== 0) {
    throw new Error(
      "An unanswered question cannot receive marks."
    );
  }

  return {
    questionId: question.questionId,
    concept: question.concept,
    difficulty: question.difficulty,
    awardedMarks: 0,
    maximumMarks: question.maximumMarks,
    correctness: 0,
    assistance: question.assistance,
    evidenceScore: 0,
    feedback: question.feedback,
    unanswered: true,
  };
}

attemptedCount++;

      weightedScore +=
        evidenceScore * difficultyWeight;

      totalWeight += difficultyWeight;

      if (question.assistance === "independent") {
        independentCount++;

        if (correctness === 1) {
          independentCorrectCount++;
        }
      }

      if (question.gradingMethod === "rubric") {
        rubricCount++;
      }

      const concept = conceptResults.get(
        question.concept
      ) ?? {
        score: 0,
        weight: 0,
        questions: 0,
      };

      concept.score +=
        evidenceScore * difficultyWeight;

      concept.weight += difficultyWeight;
      concept.questions++;

      conceptResults.set(
        question.concept,
        concept
      );

      return {
        questionId: question.questionId,
        concept: question.concept,
        difficulty: question.difficulty,
        awardedMarks: question.awardedMarks,
        maximumMarks: question.maximumMarks,
        correctness: round(correctness),
        assistance: question.assistance,
        evidenceScore: round(evidenceScore),
        feedback: question.feedback,
      };
    }
  );

  const rawAccuracy =
    awardedMarks / totalMarks;

const assessmentScore =
  totalWeight > 0
    ? weightedScore / totalWeight
    : 0;

const independentRatio =
  attemptedCount > 0
    ? independentCount / attemptedCount
    : 0;

  const conceptCoverage = Math.min(
    1,
    conceptResults.size / 3
  );

 const sampleConfidence = Math.min(
  1,
  attemptedCount / 8
);

  const evidenceConfidence =
    sampleConfidence *
    (0.5 + 0.5 * independentRatio) *
    (0.5 + 0.5 * conceptCoverage);

  const priorMastery =
    input.previousMastery ?? 0.5;

  const evidenceWeight =
    0.8 * evidenceConfidence;

  const updatedMastery =
    priorMastery * (1 - evidenceWeight) +
    assessmentScore * evidenceWeight;

  const concepts = Array.from(
    conceptResults.entries()
  ).map(([concept, result]) => ({
    concept,
    evidenceScore: round(
      result.score / result.weight
    ),
    questionCount: result.questions,
  }));

  const weakConcepts = concepts
    .filter(c => c.evidenceScore < 0.5)
    .sort(
      (a, b) =>
        a.evidenceScore - b.evidenceScore
    );

  const strongConcepts = concepts.filter(
    c =>
      c.evidenceScore >= 0.8 &&
      c.questionCount >= 2
  );
if (unansweredCount > 0) {
  warnings.push(
    `${unansweredCount} question(s) were not attempted. ` +
    "They affect raw marks but are excluded " +
    "from mastery evidence."
  );
}

if (attemptedCount === 0) {
  warnings.push(
    "No questions were attempted. " +
    "There is insufficient evidence to update mastery."
  );
}
 if (attemptedCount < 5) {
    warnings.push(
      "Small assessment sample. Mastery remains provisional."
    );
  }

  if (
  attemptedCount > 0 &&
  independentRatio < 0.5
) {
    warnings.push(
      "Most answers were assisted. " +
      "Independent understanding is not established."
    );
  }

  if (rubricCount > 0) {
    warnings.push(
      "Some answers were graded using a rubric. " +
      "Their grading may require verification."
    );
  }

  if (input.previousMastery === null) {
    warnings.push(
      "Previous mastery was unknown. " +
      "A neutral prior of 0.5 was used."
    );
  }

  const demonstratedMastery =
    updatedMastery >= 0.8 &&
    assessmentScore >= 0.8 &&
    evidenceConfidence >= 0.75 &&
    independentRatio >= 0.8 &&
    weakConcepts.length === 0;

  const masteryBand =
    demonstratedMastery
      ? "strong"
      : updatedMastery >= 0.6
        ? "developing"
        : updatedMastery >= 0.35
          ? "partial"
          : "weak";

  const recommendedAction =
  attemptedCount === 0
    ? "Complete a diagnostic assessment before revising mastery."
    : assessmentScore < 0.4
      ? "Relearn fundamentals and attempt a fresh diagnostic."
      : weakConcepts.length > 0
        ? "Target weak concepts with focused practice."
        : independentRatio < 0.8
          ? "Attempt new questions without assistance."
          : demonstratedMastery
            ? "Maintain mastery through spaced revision."
            : "Continue independent practice and reassess.";

  return {
    chapterId: input.chapterId,
    chapterTitle: input.chapterTitle,

    totalQuestions: input.questions.length,
    attemptedCount,
unansweredCount,
    totalMarks,
    awardedMarks,

    rawAccuracy: round(rawAccuracy),

    assessmentScore: round(assessmentScore),

    previousMastery: input.previousMastery,

    updatedMastery: round(updatedMastery),

    masteryChange:
      input.previousMastery === null
        ? null
        : round(
            updatedMastery -
            input.previousMastery
          ),

    evidenceConfidence:
      round(evidenceConfidence),

    independentRatio: round(independentRatio),

    independentCount,
    independentCorrectCount,

    masteryBand,
    demonstratedMastery,

    weakConcepts,
    strongConcepts,
    concepts,
    questionResults,

    recommendedAction,

    replanRecommended:
  attemptedCount > 0 &&
  (
    assessmentScore < 0.5 ||
    weakConcepts.length > 0 ||
    (
      input.previousMastery !== null &&
      updatedMastery <
        input.previousMastery - 0.1
    )
  ),

    warnings,

    methodology: {
      difficultyWeights,
      assistanceWeights,
      evidenceWeight: round(evidenceWeight),
      disclaimer:
        "Mastery and confidence scores are planning " +
        "heuristics, not validated psychological measures.",
    },
  };
}

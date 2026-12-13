import {
  practiceQuestionSchema,
  studentAnswerSchema,
  type PracticeQuestion,
  type StudentAnswer,
} from "./question-schema.ts";

import {
  evaluateQuiz,
  type QuizInput,
} from "../quiz-evaluator.ts";

export function gradeObjectiveQuestion(
  rawQuestion: PracticeQuestion,
  rawAnswer: StudentAnswer
) {
  const question =
    practiceQuestionSchema.parse(rawQuestion);

  const answer =
    studentAnswerSchema.parse(rawAnswer);

  if (question.questionId !== answer.questionId) {
    throw new Error(
      "Answer does not belong to this question."
    );
  }

  const unanswered =
    answer.answer === null ||
    (
      typeof answer.answer === "string" &&
      answer.answer.trim() === ""
    );

  let correct = false;

  let expectedAnswer: string;

  if (question.type === "multiple_choice") {
    const correctOption = question.options.find(
      option =>
        option.optionId === question.correctOptionId
    );

    if (!correctOption) {
      throw new Error("Invalid question configuration.");
    }

    expectedAnswer = correctOption.text;

    if (!unanswered) {
      if (typeof answer.answer !== "string") {
        throw new Error(
          "Multiple-choice answers must use an option ID."
        );
      }

      const validOption = question.options.some(
        option => option.optionId === answer.answer
      );

      if (!validOption) {
        throw new Error("Invalid answer option.");
      }

      correct =
        answer.answer === question.correctOptionId;
    }
  } else {
    expectedAnswer = [
      question.correctValue,
      question.unit,
    ].filter(value => value !== "").join(" ");

    if (!unanswered) {
      const numericAnswer =
        typeof answer.answer === "number"
          ? answer.answer
          : Number(answer.answer);

      if (!Number.isFinite(numericAnswer)) {
        throw new Error("Invalid numerical answer.");
      }

      const tolerance = Math.max(
        question.absoluteTolerance,
        Math.abs(question.correctValue) *
          question.relativeTolerance
      );

      correct =
        Math.abs(
          numericAnswer - question.correctValue
        ) <= tolerance;
    }
  }

  const awardedMarks =
    correct ? question.maximumMarks : 0;

  const feedback = [
    unanswered
      ? "Question was not attempted."
      : correct
        ? "Correct answer."
        : "Incorrect answer.",

    `Expected answer: ${expectedAnswer}.`,

    question.explanation,
  ].join(" ");

  return {
    questionId: question.questionId,

    concept: question.concept,

    difficulty: question.difficulty,

    maximumMarks: question.maximumMarks,

    awardedMarks,

    assistance: answer.assistance,

    gradingMethod: "objective" as const,

    feedback,

    correct,

    unanswered,

    expectedAnswer,
  };
}

export function evaluateObjectiveAssessment(input: {
  chapterId: string;
  chapterTitle: string;
  previousMastery: number | null;
  questions: PracticeQuestion[];
  answers: StudentAnswer[];
}) {
  if (input.questions.length === 0) {
    throw new Error("Assessment contains no questions.");
  }

  const questionIds = new Set(
    input.questions.map(question => question.questionId)
  );

  if (questionIds.size !== input.questions.length) {
    throw new Error("Duplicate assessment questions.");
  }

  const answerMap = new Map(
    input.answers.map(answer => [
      answer.questionId,
      answer,
    ])
  );

  if (answerMap.size !== input.answers.length) {
    throw new Error("Duplicate submitted answers.");
  }

  for (const answer of input.answers) {
    if (!questionIds.has(answer.questionId)) {
      throw new Error("Unknown submitted question.");
    }
  }

  const graded = input.questions.map(question => {
    if (question.chapterId !== input.chapterId) {
      throw new Error(
        "Question belongs to a different chapter."
      );
    }

    const answer = answerMap.get(question.questionId);

    if (!answer) {
      throw new Error(
        `Missing answer record: ${question.questionId}`
      );
    }

    return gradeObjectiveQuestion(question, answer);
  });

  const quizInput: QuizInput = {
    chapterId: input.chapterId,

    chapterTitle: input.chapterTitle,

    previousMastery: input.previousMastery,

    questions: graded,
  };

  const evaluation = evaluateQuiz(quizInput);

  return {
    ...evaluation,

    gradedAnswers: graded,

    remediationEstimateMinutes:
      evaluation.replanRecommended ? 45 : 0,

    remediationEstimateBasis:
      "Default planning heuristic, not measured learning time.",
  };
}
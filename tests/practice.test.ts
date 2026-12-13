import test from "node:test";
import assert from "node:assert/strict";

import {
  getPracticeQuestions,
  getPracticeQuestion,
  getPracticeChapters,
} from "../agent/lib/practice/question-bank.ts";

import {
  toPublicQuestion,
  practiceQuestionSchema,
  practiceSubmissionSchema,
} from "../agent/lib/practice/question-schema.ts";

import {
  gradeObjectiveQuestion,
  evaluateObjectiveAssessment,
} from "../agent/lib/practice/objective-grader.ts";

const chapterId = "root-locus";

const questions =
  getPracticeQuestions(chapterId);

const first = questions[0];

function correctAnswers(
  assistance: "independent" | "hint" | "solution"
) {
  return questions.map(question => ({
    questionId: question.questionId,

    answer:
      question.type === "multiple_choice"
        ? question.correctOptionId
        : question.correctValue,

    assistance,
  }));
}

function evaluate(
  assistance: "independent" | "hint" | "solution"
) {
  return evaluateObjectiveAssessment({
    chapterId,
    chapterTitle: "Root locus",
    previousMastery: 0.5,
    questions,
    answers: correctAnswers(assistance),
  });
}

test("Question bank contains four supported chapters", () => {
  assert.equal(getPracticeChapters().length, 4);
});

test("Question bank contains 32 questions", () => {
  const total = getPracticeChapters().reduce(
    (sum, chapter) => sum + chapter.questionCount,
    0
  );

  assert.equal(total, 32);
});

test("Every supported chapter has eight questions", () => {
  for (const chapter of getPracticeChapters()) {
    assert.equal(chapter.questionCount, 8);
  }
});

test("Unknown chapters have no invented questions", () => {
  assert.deepEqual(
    getPracticeQuestions("chapter-4"),
    []
  );

  assert.deepEqual(
    getPracticeQuestions("chapter-13"),
    []
  );
});

test("Question IDs are globally unique", () => {
  const all = getPracticeChapters().flatMap(
    chapter => getPracticeQuestions(chapter.chapterId)
  );

  assert.equal(
    new Set(all.map(q => q.questionId)).size,
    all.length
  );
});

test("Public questions do not expose solutions", () => {
  for (const question of questions) {
    const publicQuestion = toPublicQuestion(question);

    for (const key of [
      "correctOptionId",
      "correctValue",
      "absoluteTolerance",
      "relativeTolerance",
      "explanation",
      "hint",
    ]) {
      assert.equal(
        Object.hasOwn(publicQuestion, key),
        false
      );
    }
  }
});

test("Correct independent answer receives full marks", () => {
  const answer = correctAnswers("independent")[0];

  const graded =
    gradeObjectiveQuestion(first, answer);

  assert.equal(graded.correct, true);
  assert.equal(
    graded.awardedMarks,
    first.maximumMarks
  );
});

test("Incorrect answer receives zero marks", () => {
  if (first.type !== "multiple_choice") {
    throw new Error("Expected MCQ.");
  }

  const wrong = first.options.find(
    option => option.optionId !== first.correctOptionId
  )!;

  const result = gradeObjectiveQuestion(first, {
    questionId: first.questionId,
    answer: wrong.optionId,
    assistance: "independent",
  });

  assert.equal(result.correct, false);
  assert.equal(result.awardedMarks, 0);
});

test("Unanswered question receives zero marks", () => {
  const result = gradeObjectiveQuestion(first, {
    questionId: first.questionId,
    answer: null,
    assistance: "independent",
  });

  assert.equal(result.unanswered, true);
  assert.equal(result.awardedMarks, 0);
});

test("Invalid option ID is rejected", () => {
  assert.throws(() =>
    gradeObjectiveQuestion(first, {
      questionId: first.questionId,
      answer: "INVALID",
      assistance: "independent",
    })
  );
});

test("Mismatched question ID is rejected", () => {
  assert.throws(() =>
    gradeObjectiveQuestion(first, {
      questionId: "unknown-question",
      answer: "A",
      assistance: "independent",
    })
  );
});

test("Numerical tolerance accepts close answers", () => {
  const question =
    getPracticeQuestion("bode-8")!;

  const result = gradeObjectiveQuestion(question, {
    questionId: question.questionId,
    answer: 1.73,
    assistance: "independent",
  });

  assert.equal(result.correct, true);
});

test("Numerical tolerance rejects distant answers", () => {
  const question =
    getPracticeQuestion("bode-8")!;

  const result = gradeObjectiveQuestion(question, {
    questionId: question.questionId,
    answer: 2,
    assistance: "independent",
  });

  assert.equal(result.correct, false);
});

test("Invalid numerical answer is rejected", () => {
  const question =
    getPracticeQuestion("bode-8")!;

  assert.throws(() =>
    gradeObjectiveQuestion(question, {
      questionId: question.questionId,
      answer: "not a number",
      assistance: "independent",
    })
  );
});

test("Perfect independent assessment has full evidence score", () => {
  const result = evaluate("independent");

  assert.equal(result.rawAccuracy, 1);
  assert.equal(result.assessmentScore, 1);
  assert.equal(result.independentRatio, 1);
  assert.equal(result.evidenceConfidence, 1);
  assert.equal(result.updatedMastery, 0.9);
  assert.equal(result.demonstratedMastery, true);
});

test("Hint-assisted answers reduce mastery evidence", () => {
  const result = evaluate("hint");

  assert.equal(result.rawAccuracy, 1);
  assert.equal(result.assessmentScore, 0.6);
  assert.equal(result.independentRatio, 0);
  assert.equal(result.demonstratedMastery, false);
});

test("Solution-assisted answers do not establish mastery", () => {
  const result = evaluate("solution");

  assert.equal(result.rawAccuracy, 1);
  assert.equal(result.assessmentScore, 0.2);
  assert.equal(result.demonstratedMastery, false);
  assert.equal(result.replanRecommended, true);
});

test("Missing answer records are rejected", () => {
  assert.throws(() =>
    evaluateObjectiveAssessment({
      chapterId,
      chapterTitle: "Root locus",
      previousMastery: 0.5,
      questions,
      answers:
        correctAnswers("independent").slice(1),
    })
  );
});

test("Duplicate answers are rejected", () => {
  const answers = correctAnswers("independent");

  assert.throws(() =>
    evaluateObjectiveAssessment({
      chapterId,
      chapterTitle: "Root locus",
      previousMastery: 0.5,
      questions,
      answers: [...answers, answers[0]],
    })
  );
});

test("Duplicate submission IDs are rejected", () => {
  const answer = correctAnswers("independent")[0];

  const result = practiceSubmissionSchema.safeParse({
    assessmentId: "test-assessment",
    chapterId,
    previousMastery: 0.5,
    answers: [answer, answer],
  });

  assert.equal(result.success, false);
});

test("Invalid correct option configuration is rejected", () => {
  const result = practiceQuestionSchema.safeParse({
    ...first,
    correctOptionId: "INVALID",
  });

  assert.equal(result.success, false);
});

test("Question bank retrieval does not mutate originals", () => {
  const retrieved = getPracticeQuestions(chapterId);

  retrieved[0].prompt = "Modified";

  assert.notEqual(
    getPracticeQuestions(chapterId)[0].prompt,
    "Modified"
  );
});
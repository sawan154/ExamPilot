import test from "node:test";
import assert from "node:assert/strict";

import {
  evaluateQuiz,
  type QuizInput,
} from "../agent/lib/quiz-evaluator.ts";

function createQuestion(
  id: number,
  marks: number,
  unanswered = false
): QuizInput["questions"][number] {
  return {
    questionId: `question-${id}`,
    concept: `concept-${id}`,
    difficulty: "intermediate",
    maximumMarks: 2,
    awardedMarks: marks,
    assistance: "independent",
    gradingMethod: "objective",
    feedback: "Regression test.",
    unanswered,
  };
}

function evaluate(
  questions: QuizInput["questions"],
  previousMastery = 0.5
) {
  return evaluateQuiz({
    chapterId: "root-locus",
    chapterTitle: "Root locus",
    previousMastery,
    questions,
  });
}

test("Blank assessment preserves previous mastery", () => {
  const result = evaluate(
    Array.from({ length: 8 }, (_, i) =>
      createQuestion(i, 0, true)
    )
  );

  assert.equal(result.updatedMastery, 0.5);
  assert.equal(result.evidenceConfidence, 0);
  assert.equal(result.attemptedCount, 0);
  assert.equal(result.unansweredCount, 8);
});

test("Blank assessment does not trigger replanning", () => {
  const result = evaluate([
    createQuestion(1, 0, true),
  ]);

  assert.equal(result.replanRecommended, false);
  assert.equal(result.demonstratedMastery, false);
  assert.equal(result.weakConcepts.length, 0);
});

test("Unanswered questions affect raw marks", () => {
  const result = evaluate([
    createQuestion(1, 2),
    createQuestion(2, 0, true),
  ]);

  assert.equal(result.rawAccuracy, 0.5);
  assert.equal(result.totalMarks, 4);
  assert.equal(result.awardedMarks, 2);
});

test("Unanswered questions do not reduce attempted-answer score", () => {
  const result = evaluate([
    createQuestion(1, 2),
    createQuestion(2, 0, true),
  ]);

  assert.equal(result.assessmentScore, 1);
  assert.equal(result.attemptedCount, 1);
  assert.equal(result.independentCount, 1);
});

test("Small sample cannot demonstrate mastery", () => {
  const result = evaluate([
    createQuestion(1, 2),
    ...Array.from({ length: 7 }, (_, i) =>
      createQuestion(i + 2, 0, true)
    ),
  ]);

  assert.ok(result.evidenceConfidence < 0.5);
  assert.equal(result.demonstratedMastery, false);
});

test("Incorrect attempted answers remain valid evidence", () => {
  const result = evaluate(
    Array.from({ length: 8 }, (_, i) =>
      createQuestion(i, 0)
    )
  );

  assert.equal(result.attemptedCount, 8);
  assert.equal(result.evidenceConfidence, 1);
  assert.equal(result.updatedMastery, 0.1);
  assert.equal(result.replanRecommended, true);
});

test("Unanswered question cannot receive positive marks", () => {
  assert.throws(() =>
    evaluate([
      createQuestion(1, 2, true),
    ])
  );
});

test("Unanswered concepts are not falsely classified as weak", () => {
  const result = evaluate([
    createQuestion(1, 2),
    createQuestion(2, 0, true),
  ]);

  assert.equal(result.weakConcepts.length, 0);
  assert.equal(result.concepts.length, 1);
});

test("Perfect independent assessment establishes mastery", () => {
  const result = evaluate(
    Array.from({ length: 8 }, (_, i) =>
      createQuestion(i, 2)
    )
  );

  assert.equal(result.updatedMastery, 0.9);
  assert.equal(result.evidenceConfidence, 1);
  assert.equal(result.demonstratedMastery, true);
});

test("Unanswered questions reduce assessment confidence", () => {
  const full = evaluate(
    Array.from({ length: 8 }, (_, i) =>
      createQuestion(i, 2)
    )
  );

  const partial = evaluate(
    Array.from({ length: 8 }, (_, i) =>
      createQuestion(i, i < 4 ? 2 : 0, i >= 4)
    )
  );

  assert.ok(
    partial.evidenceConfidence <
    full.evidenceConfidence
  );

  assert.equal(partial.attemptedCount, 4);
  assert.equal(partial.unansweredCount, 4);
});
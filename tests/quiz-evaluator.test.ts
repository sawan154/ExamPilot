
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  evaluateQuiz,
  type QuizInput,
} from "../agent/lib/quiz-evaluator.ts";

type Question = QuizInput["questions"][number];

const question: Question = {
  questionId: "q1",
  concept: "Root locus rules",
  difficulty: "basic",
  maximumMarks: 5,
  awardedMarks: 5,
  assistance: "independent",
  gradingMethod: "objective",
  feedback: "Correct answer.",
};

const base: QuizInput = {
  chapterId: "root-locus",
  chapterTitle: "Root locus",
  previousMastery: 0.5,
  questions: [question],
};

test("Calculates raw accuracy correctly", () => {
  const result = evaluateQuiz(base);

  assert.equal(result.rawAccuracy, 1);
  assert.equal(result.awardedMarks, 5);
});

test("Handles partially correct answers", () => {
  const result = evaluateQuiz({
    ...base,
    questions: [{
      ...question,
      awardedMarks: 2.5,
    }],
  });

  assert.equal(result.rawAccuracy, 0.5);
});

test("Penalizes assisted answers", () => {
  const result = evaluateQuiz({
    ...base,
    questions: [{
      ...question,
      assistance: "hint",
    }],
  });

  assert.equal(result.rawAccuracy, 1);
  assert.equal(result.assessmentScore, 0.6);
});

test("Distinguishes solution-assisted answers", () => {
  const result = evaluateQuiz({
    ...base,
    questions: [{
      ...question,
      assistance: "solution",
    }],
  });

  assert.equal(result.assessmentScore, 0.2);
});

test("Weights advanced questions more heavily", () => {
  const result = evaluateQuiz({
    ...base,
    questions: [
      question,
      {
        ...question,
        questionId: "q2",
        difficulty: "advanced",
        awardedMarks: 0,
      },
    ],
  });

  assert.equal(result.assessmentScore, 0.25);
});

test("Detects weak concepts", () => {
  const result = evaluateQuiz({
    ...base,
    questions: [{
      ...question,
      awardedMarks: 0,
    }],
  });

  assert.equal(result.weakConcepts.length, 1);
});

test("Recommends replanning for poor performance", () => {
  const result = evaluateQuiz({
    ...base,
    questions: [{
      ...question,
      awardedMarks: 0,
    }],
  });

  assert.equal(result.replanRecommended, true);
});

test("Reduces mastery after poor assessment", () => {
  const result = evaluateQuiz({
    ...base,
    previousMastery: 0.8,
    questions: [{
      ...question,
      awardedMarks: 0,
    }],
  });

  assert.ok(result.updatedMastery < 0.8);
});

test("Improves mastery after successful assessment", () => {
  const result = evaluateQuiz({
    ...base,
    previousMastery: 0.2,
  });

  assert.ok(result.updatedMastery > 0.2);
});

test("Does not establish mastery from one correct answer", () => {
  const result = evaluateQuiz(base);

  assert.equal(result.demonstratedMastery, false);
});

test("Handles unknown previous mastery", () => {
  const result = evaluateQuiz({
    ...base,
    previousMastery: null,
  });

  assert.equal(result.masteryChange, null);

  assert.ok(
    result.warnings.some(
      w => w.includes("neutral prior")
    )
  );
});

test("Rejects excessive awarded marks", () => {
  assert.throws(() =>
    evaluateQuiz({
      ...base,
      questions: [{
        ...question,
        awardedMarks: 6,
      }],
    })
  );
});

test("Rejects negative marks", () => {
  assert.throws(() =>
    evaluateQuiz({
      ...base,
      questions: [{
        ...question,
        awardedMarks: -1,
      }],
    })
  );
});

test("Rejects duplicate question identifiers", () => {
  assert.throws(() =>
    evaluateQuiz({
      ...base,
      questions: [question, question],
    })
  );
});

test("Rejects empty assessments", () => {
  assert.throws(() =>
    evaluateQuiz({
      ...base,
      questions: [],
    })
  );
});

test("Flags subjective rubric grading", () => {
  const result = evaluateQuiz({
    ...base,
    questions: [{
      ...question,
      gradingMethod: "rubric",
    }],
  });

  assert.ok(
    result.warnings.some(
      w => w.includes("rubric")
    )
  );
});

test("Recognizes strong independent performance", () => {
  const result = evaluateQuiz({
    ...base,
    previousMastery: 0.5,
    questions: Array.from(
      { length: 9 },
      (_, i) => ({
        ...question,
        questionId: `q${i + 1}`,
        concept: `Concept ${i % 3}`,
      })
    ),
  });

  assert.equal(result.demonstratedMastery, true);
  assert.equal(result.updatedMastery, 0.9);
});

test("Keeps mastery within valid bounds", () => {
  const result = evaluateQuiz(base);

  assert.ok(
    result.updatedMastery >= 0 &&
    result.updatedMastery <= 1
  );
});

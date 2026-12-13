
import { test } from "node:test";
import assert from "node:assert/strict";

import { calculateMarks } from "../agent/lib/marks.ts";

const sneha = {
  internalObtained: 18,
  internalMaximum: 30,
  externalMaximum: 70,
  passingTotal: 40,
  targetTotal: 60,
};

test("Calculates Sneha's passing requirement", () => {
  const result = calculateMarks(sneha);

  assert.equal(result.requiredToPass, 22);
  assert.equal(result.passingPossible, true);
});

test("Calculates Sneha's target requirement", () => {
  const result = calculateMarks(sneha);

  assert.equal(result.requiredForTarget, 42);
  assert.equal(result.targetExternalPercentage, 60);
});

test("Calculates maximum achievable marks", () => {
  const result = calculateMarks(sneha);

  assert.equal(result.maximumAchievableTotal, 88);
});

test("Detects an impossible target", () => {
  const result = calculateMarks({
    ...sneha,
    targetTotal: 95,
  });

  assert.equal(result.targetPossible, false);
});

test("Rejects invalid internal marks", () => {
  assert.throws(() =>
    calculateMarks({
      ...sneha,
      internalObtained: 35,
    })
  );
});

test("Rejects negative marks", () => {
  assert.throws(() =>
    calculateMarks({
      ...sneha,
      internalObtained: -5,
    })
  );
});

test("Enforces separate external passing requirement", () => {
  const result = calculateMarks({
    ...sneha,
    externalPassingMinimum: 28,
  });

  assert.equal(result.requiredToPass, 28);
  assert.equal(result.requiredForTarget, 42);
});

test("Handles already satisfied overall passing marks", () => {
  const result = calculateMarks({
    ...sneha,
    internalObtained: 30,
    passingTotal: 25,
  });

  assert.equal(result.requiredToPass, 0);
});

test("Rejects targets above total maximum marks", () => {
  assert.throws(() =>
    calculateMarks({
      ...sneha,
      targetTotal: 110,
    })
  );
});

test("Detects when passing is impossible", () => {
  const result = calculateMarks({
    ...sneha,
    passingTotal: 90,
    targetTotal: 95,
  });

  assert.equal(result.passingPossible, false);
  assert.equal(result.targetPossible, false);
});

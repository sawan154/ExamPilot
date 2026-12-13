
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  calculateAvailableTime,
  type AvailableTimeInput,
} from "../agent/lib/available-time.ts";

const base: AvailableTimeInput = {
  currentTime: "2026-12-14T21:40:00+05:30",
  examTime: "2026-12-17T10:00:00+05:30",
  commitments: [],
  additionalBufferMinutes: 0,
};

test("Calculates total remaining preparation time", () => {
  const result = calculateAvailableTime(base);

  assert.equal(result.totalMinutes, 3620);
  assert.equal(result.totalDuration, "60h 20m");
});

test("Subtracts laboratory commitments", () => {
  const result = calculateAvailableTime({
    ...base,
    commitments: [
      {
        name: "Laboratory",
        start: "2026-12-15T14:00:00+05:30",
        end: "2026-12-15T18:00:00+05:30",
        category: "academic",
      },
    ],
  });

  assert.equal(result.blockedMinutes, 240);
  assert.equal(result.availableStudyMinutes, 3380);
});

test("Does not double count overlapping commitments", () => {
  const result = calculateAvailableTime({
    ...base,
    commitments: [
      {
        name: "Laboratory",
        start: "2026-12-15T14:00:00+05:30",
        end: "2026-12-15T18:00:00+05:30",
        category: "academic",
      },
      {
        name: "Other commitment",
        start: "2026-12-15T17:00:00+05:30",
        end: "2026-12-15T19:00:00+05:30",
        category: "personal",
      },
    ],
  });

  assert.equal(result.blockedMinutes, 300);
});

test("Clips commitments at the examination deadline", () => {
  const result = calculateAvailableTime({
    ...base,
    commitments: [
      {
        name: "Travel",
        start: "2026-12-17T09:00:00+05:30",
        end: "2026-12-17T11:00:00+05:30",
        category: "travel",
      },
    ],
  });

  assert.equal(result.blockedMinutes, 60);
});

test("Ignores commitments outside preparation period", () => {
  const result = calculateAvailableTime({
    ...base,
    commitments: [
      {
        name: "After exam",
        start: "2026-12-17T12:00:00+05:30",
        end: "2026-12-17T14:00:00+05:30",
        category: "personal",
      },
    ],
  });

  assert.equal(result.blockedMinutes, 0);
  assert.equal(result.ignoredCommitments.length, 1);
});

test("Reserves additional buffer time", () => {
  const result = calculateAvailableTime({
    ...base,
    additionalBufferMinutes: 120,
  });

  assert.equal(result.availableStudyMinutes, 3500);
});

test("Rejects examination deadlines in the past", () => {
  assert.throws(() =>
    calculateAvailableTime({
      ...base,
      examTime: "2026-12-13T10:00:00+05:30",
    })
  );
});

test("Rejects invalid commitment durations", () => {
  assert.throws(() =>
    calculateAvailableTime({
      ...base,
      commitments: [
        {
          name: "Invalid",
          start: "2026-12-15T18:00:00+05:30",
          end: "2026-12-15T14:00:00+05:30",
          category: "academic",
        },
      ],
    })
  );
});

test("Warns when no sleep has been reserved", () => {
  const result = calculateAvailableTime(base);

  assert.equal(result.protectedSleepMinutes, 0);

  assert.ok(
    result.warnings.some((warning) =>
      warning.includes("sleep")
    )
  );
});

test("Never returns negative available study time", () => {
  const result = calculateAvailableTime({
    ...base,
    additionalBufferMinutes: 5000,
  });

  assert.equal(result.availableStudyMinutes, 0);
});

test("Calculates Sneha's complete preparation budget", () => {
  const result = calculateAvailableTime({
    ...base,
    commitments: [
      {
        name: "Monday night sleep",
        start: "2026-12-14T23:00:00+05:30",
        end: "2026-12-15T06:00:00+05:30",
        category: "sleep",
      },
      {
        name: "Tuesday night sleep",
        start: "2026-12-15T23:00:00+05:30",
        end: "2026-12-16T06:00:00+05:30",
        category: "sleep",
      },
      {
        name: "Wednesday night sleep",
        start: "2026-12-16T23:00:00+05:30",
        end: "2026-12-17T06:00:00+05:30",
        category: "sleep",
      },
      {
        name: "Laboratory",
        start: "2026-12-15T14:00:00+05:30",
        end: "2026-12-15T18:00:00+05:30",
        category: "academic",
      },
      {
        name: "Family engagement",
        start: "2026-12-16T19:00:00+05:30",
        end: "2026-12-16T21:00:00+05:30",
        category: "personal",
      },
    ],
    additionalBufferMinutes: 480,
  });

  assert.equal(result.protectedSleepMinutes, 1260);
  assert.equal(result.blockedMinutes, 1620);
  assert.equal(result.availableStudyMinutes, 1520);
  assert.equal(result.availableStudyDuration, "25h 20m");
});

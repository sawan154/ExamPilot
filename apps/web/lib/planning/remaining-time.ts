import type {
  FreeWindow,
  RemainingTimeResult,
} from "./replan-types";

const MINUTE = 60_000;

type RemainingTimeInput = {
  freeWindows: FreeWindow[];
  effectiveFrom: string;
  unexpectedLostMinutes: number;
  reservedBufferMinutes: number;
};

export function calculateRemainingTime(
  input: RemainingTimeInput
): RemainingTimeResult {
  const cutoff = Date.parse(input.effectiveFrom);

  if (!Number.isFinite(cutoff)) {
    throw new Error("Invalid replanning start time.");
  }

  if (
    !Number.isInteger(input.unexpectedLostMinutes) ||
    input.unexpectedLostMinutes < 0
  ) {
    throw new Error(
      "Unexpected lost time must be a non-negative integer."
    );
  }

  if (
    !Number.isInteger(input.reservedBufferMinutes) ||
    input.reservedBufferMinutes < 0
  ) {
    throw new Error("Invalid reserved buffer.");
  }

  const warnings: string[] = [];

  const windows = input.freeWindows
    .map(window => ({
      start: Date.parse(window.start),
      end: Date.parse(window.end),
    }))
    .sort((a, b) => a.start - b.start);

  let originalWindowMinutes = 0;
  let previousEnd = -Infinity;

  for (const window of windows) {
    if (
      !Number.isFinite(window.start) ||
      !Number.isFinite(window.end) ||
      window.end <= window.start
    ) {
      throw new Error("Invalid free window.");
    }

    if (window.start < previousEnd) {
      throw new Error("Free windows overlap.");
    }

    previousEnd = window.end;

    originalWindowMinutes += Math.floor(
      (window.end - window.start) / MINUTE
    );
  }

  // Round the cutoff upward to avoid scheduling
  // any portion of an already elapsed minute.
  const roundedCutoff =
    Math.ceil(cutoff / MINUTE) * MINUTE;

  const futureWindows = windows
    .filter(window => window.end > roundedCutoff)
    .map(window => ({
      start: Math.max(window.start, roundedCutoff),
      end: window.end,
    }))
    .filter(window =>
      window.end - window.start >= MINUTE
    );

  const futureWindowMinutes =
    futureWindows.reduce(
      (sum, window) =>
        sum + Math.floor(
          (window.end - window.start) / MINUTE
        ),
      0
    );

  const elapsedWindowMinutes =
    originalWindowMinutes - futureWindowMinutes;

  if (
    input.unexpectedLostMinutes >
    futureWindowMinutes
  ) {
    throw new Error(
      "Unexpected lost time exceeds remaining free time."
    );
  }

  let lossRemaining =
    input.unexpectedLostMinutes;

  const remainingWindows: FreeWindow[] = [];

  for (const window of futureWindows) {
    const duration = Math.floor(
      (window.end - window.start) / MINUTE
    );

    const removed = Math.min(
      duration,
      lossRemaining
    );

    lossRemaining -= removed;

    const start =
      window.start + removed * MINUTE;

    if (window.end - start >= MINUTE) {
      remainingWindows.push({
        start: new Date(start).toISOString(),
        end: new Date(window.end).toISOString(),
      });
    }
  }

  const remainingWindowMinutes =
    remainingWindows.reduce(
      (sum, window) =>
        sum + Math.floor(
          (
            Date.parse(window.end) -
            Date.parse(window.start)
          ) / MINUTE
        ),
      0
    );

  const reservedBufferMinutes = Math.min(
    input.reservedBufferMinutes,
    remainingWindowMinutes
  );

  const remainingAvailableStudyMinutes =
    remainingWindowMinutes -
    reservedBufferMinutes;

  if (
    reservedBufferMinutes <
    input.reservedBufferMinutes
  ) {
    warnings.push(
      "The remaining free time cannot accommodate " +
      "the full original buffer."
    );
  }

  if (remainingAvailableStudyMinutes === 0) {
    warnings.push(
      "No study time remains after protecting " +
      "the remaining buffer."
    );
  }

  if (input.unexpectedLostMinutes > 0) {
    warnings.push(
      "Unexpected lost time was allocated against " +
      "the earliest remaining free windows."
    );
  }

  return {
    originalWindowMinutes,
    elapsedWindowMinutes,
    unexpectedLostMinutes:
      input.unexpectedLostMinutes,
    remainingWindowMinutes,
    reservedBufferMinutes,
    remainingAvailableStudyMinutes,
    freeWindows: remainingWindows,
    warnings,
  };
}
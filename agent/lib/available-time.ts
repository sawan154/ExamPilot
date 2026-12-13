
import { z } from "zod";

const timestampSchema = z.iso.datetime({
  offset: true,
});

export const commitmentSchema = z.object({
  name: z.string().min(1),
  start: timestampSchema,
  end: timestampSchema,
  category: z.enum([
    "academic",
    "personal",
    "sleep",
    "meal",
    "travel",
    "break",
    "other",
  ]),
});

export const availableTimeInputSchema = z.object({
  currentTime: timestampSchema,
  examTime: timestampSchema,

  commitments: z.array(commitmentSchema),

  additionalBufferMinutes: z
    .number()
    .int()
    .nonnegative()
    .default(0),
});

export type AvailableTimeInput = z.input<
  typeof availableTimeInputSchema
>;

type Interval = {
  start: number;
  end: number;
};

const MINUTE = 60_000;

function mergeIntervals(intervals: Interval[]): Interval[] {
  const sorted = [...intervals].sort(
    (a, b) => a.start - b.start
  );

  const merged: Interval[] = [];

  for (const interval of sorted) {
    const previous = merged[merged.length - 1];

    if (!previous || interval.start > previous.end) {
      merged.push({ ...interval });
    } else {
      previous.end = Math.max(
        previous.end,
        interval.end
      );
    }
  }

  return merged;
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remaining = Math.floor(minutes % 60);

  return `${hours}h ${remaining}m`;
}

export function calculateAvailableTime(
  rawInput: AvailableTimeInput
) {
  const input = availableTimeInputSchema.parse(rawInput);

  const start = Date.parse(input.currentTime);
  const end = Date.parse(input.examTime);

  if (end <= start) {
    throw new Error(
      "Exam time must be later than the current time."
    );
  }

  const totalMinutes = (end - start) / MINUTE;

  const blockedIntervals: Interval[] = [];
  const sleepIntervals: Interval[] = [];

  const ignoredCommitments: string[] = [];
  const warnings: string[] = [];

  for (const commitment of input.commitments) {
    const originalStart = Date.parse(commitment.start);
    const originalEnd = Date.parse(commitment.end);

    if (originalEnd <= originalStart) {
      throw new Error(
        `Invalid commitment duration: ${commitment.name}`
      );
    }

    const clippedStart = Math.max(start, originalStart);
    const clippedEnd = Math.min(end, originalEnd);

    if (clippedEnd <= clippedStart) {
      ignoredCommitments.push(commitment.name);
      continue;
    }

    const interval = {
      start: clippedStart,
      end: clippedEnd,
    };

    blockedIntervals.push(interval);

    if (commitment.category === "sleep") {
      sleepIntervals.push(interval);
    }
  }

  const merged = mergeIntervals(blockedIntervals);

  const blockedMinutes = merged.reduce(
    (sum, interval) =>
      sum + (interval.end - interval.start) / MINUTE,
    0
  );

  const protectedSleepMinutes = mergeIntervals(
    sleepIntervals
  ).reduce(
    (sum, interval) =>
      sum + (interval.end - interval.start) / MINUTE,
    0
  );

  const freeWindows: {
    start: string;
    end: string;
    durationMinutes: number;
  }[] = [];

  let cursor = start;

  for (const interval of merged) {
    if (interval.start > cursor) {
      freeWindows.push({
        start: new Date(cursor).toISOString(),
        end: new Date(interval.start).toISOString(),
        durationMinutes:
          (interval.start - cursor) / MINUTE,
      });
    }

    cursor = Math.max(cursor, interval.end);
  }

  if (cursor < end) {
    freeWindows.push({
      start: new Date(cursor).toISOString(),
      end: new Date(end).toISOString(),
      durationMinutes: (end - cursor) / MINUTE,
    });
  }

  const freeMinutesBeforeBuffer =
    totalMinutes - blockedMinutes;

  const reservedBufferMinutes = Math.min(
    input.additionalBufferMinutes,
    freeMinutesBeforeBuffer
  );

  const availableStudyMinutes = Math.max(
    0,
    freeMinutesBeforeBuffer - reservedBufferMinutes
  );

  if (protectedSleepMinutes === 0) {
    warnings.push(
      "No sleep periods were supplied. This is not yet a sustainable study schedule."
    );
  }

  if (availableStudyMinutes === 0) {
    warnings.push(
      "No study time remains after commitments and buffers."
    );
  }

  if (
    input.additionalBufferMinutes >
    freeMinutesBeforeBuffer
  ) {
    warnings.push(
      "The requested buffer exceeds the remaining free time."
    );
  }

  return {
    totalMinutes,
    blockedMinutes,
    protectedSleepMinutes,
    freeMinutesBeforeBuffer,
    reservedBufferMinutes,
    availableStudyMinutes,

    totalDuration: formatDuration(totalMinutes),

    blockedDuration: formatDuration(blockedMinutes),

    availableStudyDuration:
      formatDuration(availableStudyMinutes),

    freeWindows,
    ignoredCommitments,
    warnings,

    assumptions: [
      "Overlapping commitments are counted only once.",
      "Commitments outside the preparation period are excluded.",
      "Free windows are returned before additional buffer allocation.",
      "Sleep, meals, travel and breaks must be explicitly supplied.",
      "Returned timestamps use UTC.",
    ],
  };
}

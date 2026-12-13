
import { defineTool } from "eve/tools";
import { z } from "zod";

import {
  calculateAvailableTime,
  availableTimeInputSchema,
} from "../lib/available-time.js";

export default defineTool({
  description:
    "Calculate realistic available study time before an exam. " +
    "Account for fixed commitments, sleep, meals, travel, " +
    "breaks and additional buffers. Merge overlapping " +
    "commitments to prevent double counting. " +
    "Use ISO 8601 timestamps with explicit timezone offsets. " +
    "Do not invent fixed commitments. Clearly distinguish " +
    "student-confirmed commitments from proposed reservations.",

  inputSchema: availableTimeInputSchema,

  outputSchema: z.object({
    totalMinutes: z.number(),
    blockedMinutes: z.number(),
    protectedSleepMinutes: z.number(),
    freeMinutesBeforeBuffer: z.number(),
    reservedBufferMinutes: z.number(),
    availableStudyMinutes: z.number(),

    totalDuration: z.string(),
    blockedDuration: z.string(),
    availableStudyDuration: z.string(),

    freeWindows: z.array(
      z.object({
        start: z.string(),
        end: z.string(),
        durationMinutes: z.number(),
      })
    ),

    ignoredCommitments: z.array(z.string()),
    warnings: z.array(z.string()),
    assumptions: z.array(z.string()),
  }),

  async execute(input) {
    return calculateAvailableTime(input);
  },
});

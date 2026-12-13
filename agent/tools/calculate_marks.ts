
import { defineTool } from "eve/tools";
import { z } from "zod";

import {
  calculateMarks,
  marksInputSchema,
} from "../lib/marks.js";

export default defineTool({
  description:
    "Calculate the external examination marks a student needs " +
    "to pass and achieve their desired overall score. " +
    "Use this tool whenever internal marks, passing marks, " +
    "target marks, or examination score requirements " +
    "need to be calculated. Never invent missing inputs.",

  inputSchema: marksInputSchema,

  outputSchema: z.object({
    internalObtained: z.number(),
    internalMaximum: z.number(),
    externalMaximum: z.number(),
    totalMaximum: z.number(),
    passingTotal: z.number(),
    targetTotal: z.number(),

    requiredToPass: z.number(),
    requiredForTarget: z.number(),

    passingExternalPercentage: z.number(),
    targetExternalPercentage: z.number(),

    maximumAchievableTotal: z.number(),

    passingPossible: z.boolean(),
    targetPossible: z.boolean(),

    additionalMarksBeyondPassing: z.number(),

    assumptions: z.array(z.string()),
  }),

  async execute(input) {
    return calculateMarks(input);
  },
});

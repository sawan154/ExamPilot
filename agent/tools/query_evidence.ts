
import { defineTool } from "eve/tools";
import { z } from "zod";

import {
  evidenceCategorySchema,
  verificationStatusSchema,
  sourceTypeSchema,
} from "../lib/evidence/evidence-schema.ts";

import {
  queryEvidence,
} from "../lib/evidence/evidence-ledger.ts";

import {
  evidenceState,
} from "../lib/evidence/evidence-state.ts";

export default defineTool({
  description:
    "Retrieve previously recorded academic evidence from the current session. Filter by subject, category, source type or verification status. Use before making evidence-dependent academic decisions.",

  inputSchema: z.object({
    subject:
      z.string().min(1).optional(),

    category:
      evidenceCategorySchema.optional(),

    verificationStatus:
      verificationStatusSchema.optional(),

    sourceType:
      sourceTypeSchema.optional(),

    offset:
      z.number().int().min(0).default(0),

    limit:
      z.number().int().min(1).max(25).default(10),
  }),

  availableInSubagents: false,

  async execute(input) {
    const {
      offset,
      limit,
      ...filters
    } = input;

    const ledger = evidenceState.get();

    const matches = queryEvidence(
      ledger,
      filters
    );

    const records = matches.slice(
      offset,
      offset + limit
    );

    const nextOffset =
      offset + records.length;

    return {
      totalMatches: matches.length,

      returnedCount: records.length,

      records,

      offset,

      hasMore:
        nextOffset < matches.length,

      nextOffset:
        nextOffset < matches.length
          ? nextOffset
          : null,

      storage:
        "eve-session-state",

      limitations: [
        "Subject filtering uses normalized exact matching.",
        "Stored evidence is not automatically verified.",
        "Confidence scores are provisional assessments.",
      ],
    };
  },
});

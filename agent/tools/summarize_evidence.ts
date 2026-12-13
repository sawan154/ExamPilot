
import { defineTool } from "eve/tools";
import { z } from "zod";

import {
  summarizeEvidence,
} from "../lib/evidence/evidence-ledger.ts";

import {
  evidenceState,
} from "../lib/evidence/evidence-state.ts";

export default defineTool({
  description:
    "Summarize the current session's evidence ledger, including source distribution, verification status and potential conflicting academic claims.",

  inputSchema: z.object({
    conflictOffset:
      z.number().int().min(0).default(0),

    conflictLimit:
      z.number().int().min(1).max(20).default(10),
  }),

  availableInSubagents: false,

  async execute(input) {
    const ledger = evidenceState.get();

    const summary =
      summarizeEvidence(ledger);

    const conflicts =
      summary.conflicts.slice(
        input.conflictOffset,
        input.conflictOffset +
          input.conflictLimit
      );

    const nextOffset =
      input.conflictOffset +
      conflicts.length;

    return {
      totalRecords:
        summary.totalRecords,

      distinctClaims:
        summary.distinctClaims,

      byStatus:
        summary.byStatus,

      bySource:
        summary.bySource,

      conflictCount:
        summary.conflictCount,

      returnedConflictCount:
        conflicts.length,

      conflicts,

      nextConflictOffset:
        nextOffset < summary.conflictCount
          ? nextOffset
          : null,

      storage:
        "eve-session-state",

      limitations: [
        "Potential conflicts require contextual review.",
        "Evidence frequency does not establish truth.",
        "Confidence is not a calibrated probability.",
        "Missing evidence does not prove a claim false.",
      ],
    };
  },
});

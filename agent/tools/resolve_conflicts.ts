import { defineTool } from "eve/tools";

import {
  conflictResolutionInputSchema,
  resolveEvidenceConflicts,
} from "../lib/evidence/conflict-resolution.ts";

import {
  evidenceState,
} from "../lib/evidence/evidence-state.ts";

export default defineTool({
  description:
    "Evaluate competing evidence using verification " +
    "status and category-specific source authority. " +
    "Resolve supported conflicts conservatively, " +
    "preserve uncertainty, and explain decisions " +
    "without modifying original evidence.",

  inputSchema: conflictResolutionInputSchema,

  availableInSubagents: false,

  async execute(input) {
    const ledger = evidenceState.get();

    return resolveEvidenceConflicts(
      ledger,
      input,
    );
  },
});
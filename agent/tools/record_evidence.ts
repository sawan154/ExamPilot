
import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  documentState,
} from "../lib/documents/document-state.ts";

import {
  validateDocumentReferences,
} from "../lib/evidence/document-reference.ts";
import {
  validateEvidenceBatchProvenance,
} from "../lib/evidence/evidence-provenance.ts";

import {
  evidenceInputSchema,
} from "../lib/evidence/evidence-schema.ts";

import {
  addEvidenceBatch,
} from "../lib/evidence/evidence-ledger.ts";

import {
  evidenceState,
} from "../lib/evidence/evidence-state.ts";

export default defineTool({
  description:
    "Record academic evidence in the current session's durable ledger. Preserve source references, extraction methods, confidence and verification status. Never fabricate evidence.",

  inputSchema: z.object({
    records: z.array(evidenceInputSchema)
      .min(1)
      .max(25),
  }),

  availableInSubagents: false,

  async execute({ records }) {
    validateEvidenceBatchProvenance(records);
    validateDocumentReferences(
  records,
  documentState.get(),
);
    let result:
      ReturnType<typeof addEvidenceBatch>
      | undefined;

    evidenceState.update((current) => {
      result = addEvidenceBatch(
        current,
        records
      );

      if (result.ledger.records.length > 1000) {
        throw new Error(
          "Evidence ledger record limit exceeded."
        );
      }

      const size = Buffer.byteLength(
        JSON.stringify(result.ledger),
        "utf8"
      );

      if (size > 1024 * 1024) {
        throw new Error(
          "Evidence ledger size limit exceeded."
        );
      }

      return result.ledger;
    });

    if (!result) {
      throw new Error(
        "Evidence state update did not complete."
      );
    }

    const saved =
      result as ReturnType<typeof addEvidenceBatch>;

    return {
      addedCount: saved.addedCount,

      duplicateCount: saved.duplicateCount,

      totalRecords:
        saved.ledger.records.length,

      records: saved.records.map(
        (record) => ({
          evidenceId: record.evidenceId,
          subject: record.evidence.subject,
          predicate: record.evidence.predicate,
          value: record.evidence.value,
          sourceReference:
            record.evidence.source.sourceReference,
          verificationStatus:
            record.evidence.verificationStatus,
        })
      ),

      storage:
        "eve-session-state",

      message:
        "Evidence recorded in the current session.",
    };
  },
});

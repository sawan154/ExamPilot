import { defineTool } from "eve/tools";

import { z } from "zod";

import {
  syllabusMappingInputSchema,
  mapSyllabus,
  normalizeTopic,
} from "../lib/documents/syllabus-mapping.ts";

import {
  evidenceState,
} from "../lib/evidence/evidence-state.ts";

export default defineTool({
  description:
    "Map student chapters to verified syllabus topics " +
    "for a specific examination context. Identify " +
    "ambiguous matches, uncovered topics and material gaps.",

  inputSchema: syllabusMappingInputSchema.extend({
    examContext: z.string().trim().min(1),
  }),

  availableInSubagents: false,

  async execute(input) {
    const ledger = evidenceState.get();

    for (const topic of input.syllabusTopics) {
      for (const evidenceId of topic.evidenceIds) {
        const record = ledger.records.find(
          item => item.evidenceId === evidenceId
        );

        if (!record) {
          throw new Error(
            `Unknown evidence ID: ${evidenceId}`
          );
        }

        const evidence = record.evidence;

        if (
          evidence.category !== "syllabus_membership" ||
          evidence.source.sourceType !== "official_syllabus" ||
          evidence.predicate !== "included_in_syllabus" ||
          evidence.value !== true ||
          evidence.verificationStatus !== "verified"
        ) {
          throw new Error(
            `Evidence ${evidenceId} does not establish ` +
            "verified syllabus membership."
          );
        }

        if (
          normalizeTopic(evidence.subject) !==
          normalizeTopic(topic.title)
        ) {
          throw new Error(
            `Evidence subject does not match topic: ${topic.title}`
          );
        }

        if (
          normalizeTopic(evidence.context) !==
          normalizeTopic(input.examContext)
        ) {
          throw new Error(
            "Evidence belongs to a different exam context."
          );
        }
      }
    }

    return {
      examContext: input.examContext,
      ...mapSyllabus(input),
    };
  },
});
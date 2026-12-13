import { defineTool } from "eve/tools";

import {
  pastPaperInputSchema,
  analyzePastPapers,
} from "../lib/documents/past-paper-analysis.ts";

import {
  normalizeTopic,
} from "../lib/documents/syllabus-mapping.ts";

import {
  evidenceState,
} from "../lib/evidence/evidence-state.ts";

export default defineTool({
  description:
    "Analyze historical examination appearances and " +
    "observed marks using recorded evidence. Distinguish " +
    "present, absent and unknown observations. Produce " +
    "ranking-compatible historical evidence without " +
    "predicting future exam questions.",

  inputSchema: pastPaperInputSchema,

  availableInSubagents: false,

  async execute(input) {
    const ledger = evidenceState.get();

    for (const observation of input.observations) {
      if (observation.status === "unknown") {
        continue;
      }

      const paper = input.papers.find(
        item => item.paperId === observation.paperId
      );

      const topic = input.topics.find(
        item => item.topicId === observation.topicId
      );

      if (!paper || !topic) {
        throw new Error(
          "Unknown paper or topic reference."
        );
      }

      const expectedContext = normalizeTopic(
        `${input.examContext} ${paper.year}`
      );

      let supportedAppearance = false;
      let supportedMarks = false;

      for (const evidenceId of observation.evidenceIds) {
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
          evidence.verificationStatus === "rejected" ||
          evidence.verificationStatus === "disputed" ||
          evidence.verificationStatus === "unverified"
        ) {
          throw new Error(
            "Evidence is not eligible for historical analysis."
          );
        }

        if (
          evidence.source.sourceType !== "past_paper" &&
          evidence.source.sourceType !== "student_self_report"
        ) {
          throw new Error(
            "Unsupported historical evidence source."
          );
        }

        if (
          normalizeTopic(evidence.subject) !==
          normalizeTopic(topic.title)
        ) {
          throw new Error(
            "Historical evidence topic mismatch."
          );
        }

        if (
          normalizeTopic(evidence.context) !==
          expectedContext
        ) {
          throw new Error(
            "Historical evidence exam context mismatch."
          );
        }

        if (
          observation.status === "absent" &&
          (
            evidence.source.sourceType !== "past_paper" ||
            evidence.verificationStatus !== "verified"
          )
        ) {
          throw new Error(
            "Confirmed absence requires verified paper evidence."
          );
        }

        if (
          evidence.category === "exam_appearance" &&
          evidence.predicate === "appeared_in_paper" &&
          evidence.value ===
            (observation.status === "present")
        ) {
          supportedAppearance = true;
        }

        if (
          evidence.category === "exam_marks" &&
          evidence.predicate === "observed_marks" &&
          typeof evidence.value === "number" &&
          evidence.value === observation.observedMarks
        ) {
          supportedMarks = true;

          if (
            observation.status === "present" &&
            evidence.value > 0
          ) {
            supportedAppearance = true;
          }
        }
      }

      if (!supportedAppearance) {
        throw new Error(
          "Observation lacks supporting appearance evidence."
        );
      }

      if (
        observation.status === "present" &&
        observation.observedMarks !== null &&
        !supportedMarks
      ) {
        throw new Error(
          "Observed marks lack supporting evidence."
        );
      }
    }

    return analyzePastPapers(input);
  },
});
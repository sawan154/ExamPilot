import { z } from "zod";

const nonEmpty = z.string().trim().min(1);

export const paperSchema = z.object({
  paperId: nonEmpty,
  year: z.number().int().min(1900).max(2100),
  title: nonEmpty,
  sourceReference: nonEmpty,

  reviewStatus: z.enum([
    "complete",
    "partial",
    "unreviewed",
  ]),

  maximumMarks: z.number().positive().nullable(),
});

export const paperTopicSchema = z.object({
  topicId: nonEmpty,
  title: nonEmpty,
});

export const paperObservationSchema = z.object({
  paperId: nonEmpty,
  topicId: nonEmpty,

  status: z.enum([
    "present",
    "absent",
    "unknown",
  ]),

  observedMarks: z.number().nonnegative().nullable(),

  evidenceIds: z.array(nonEmpty).default([]),

  notes: z.array(nonEmpty).default([]),
});

export const pastPaperInputSchema = z.object({
  examContext: nonEmpty,

  papers: z.array(paperSchema).min(1),

  topics: z.array(paperTopicSchema).min(1),

  observations: z.array(paperObservationSchema),
});

export type PastPaperInput =
  z.input<typeof pastPaperInputSchema>;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function analyzePastPapers(
  rawInput: PastPaperInput,
) {
  const input = pastPaperInputSchema.parse(rawInput);

  const paperMap = new Map(
    input.papers.map(paper => [
      paper.paperId,
      paper,
    ])
  );

  const topicMap = new Map(
    input.topics.map(topic => [
      topic.topicId,
      topic,
    ])
  );

  if (paperMap.size !== input.papers.length) {
    throw new Error("Duplicate paper IDs.");
  }

  if (topicMap.size !== input.topics.length) {
    throw new Error("Duplicate topic IDs.");
  }

  const observationMap = new Map<
    string,
    typeof input.observations[number]
  >();

  for (const observation of input.observations) {
    const paper = paperMap.get(observation.paperId);

    if (!paper) {
      throw new Error("Unknown paper ID.");
    }

    if (!topicMap.has(observation.topicId)) {
      throw new Error("Unknown topic ID.");
    }

    const key = JSON.stringify([
      observation.paperId,
      observation.topicId,
    ]);

    if (observationMap.has(key)) {
      throw new Error(
        "Duplicate paper-topic observation."
      );
    }

    if (
      observation.status === "absent" &&
      paper.reviewStatus !== "complete"
    ) {
      throw new Error(
        "Absence requires a completely reviewed paper."
      );
    }

    if (
      observation.status !== "unknown" &&
      paper.reviewStatus === "unreviewed"
    ) {
      throw new Error(
        "Unreviewed papers cannot establish observations."
      );
    }

    if (
      observation.status === "present" &&
      observation.observedMarks !== null &&
      observation.observedMarks <= 0
    ) {
      throw new Error(
        "Known marks for a present topic must be positive."
      );
    }

    if (
      observation.status === "unknown" &&
      observation.observedMarks !== null
    ) {
      throw new Error(
        "Unknown observations cannot contain marks."
      );
    }

    if (
      observation.status === "absent" &&
      observation.observedMarks !== null &&
      observation.observedMarks !== 0
    ) {
      throw new Error(
        "Absent topics cannot have positive marks."
      );
    }

    if (
      observation.observedMarks !== null &&
      paper.maximumMarks !== null &&
      observation.observedMarks > paper.maximumMarks
    ) {
      throw new Error(
        "Observed marks exceed paper maximum."
      );
    }

    if (
      observation.status !== "unknown" &&
      observation.evidenceIds.length === 0
    ) {
      throw new Error(
        "Known observations require evidence references."
      );
    }

    observationMap.set(key, observation);
  }

  const topicAnalysis = input.topics.map(topic => {
    const observations = input.papers.map(paper => {
      const key = JSON.stringify([
        paper.paperId,
        topic.topicId,
      ]);

      const observation = observationMap.get(key);

      return {
        paperId: paper.paperId,
        year: paper.year,
        sourceReference: paper.sourceReference,

        status: observation?.status ?? "unknown",

        observedMarks:
          observation?.observedMarks ?? null,

        evidenceIds:
          observation?.evidenceIds ?? [],

        notes:
          observation?.notes ?? [],
      };
    });

    const present = observations.filter(
      item => item.status === "present"
    );

    const absent = observations.filter(
      item => item.status === "absent"
    );

    const unknown = observations.filter(
      item => item.status === "unknown"
    );

    const knownCount =
      present.length + absent.length;

    const knownMarks = present
      .map(item => item.observedMarks)
      .filter(
        (marks): marks is number => marks !== null
      );

    const totalObservedMarks = knownMarks.reduce(
      (sum, marks) => sum + marks,
      0,
    );

    const appearanceRate =
      knownCount > 0
        ? round(present.length / knownCount * 100)
        : null;

    const warnings: string[] = [];

    if (knownCount < 3) {
      warnings.push(
        "Small historical sample. " +
        "Do not interpret as exam probability."
      );
    }

    if (unknown.length > 0) {
      warnings.push(
        "Some papers have unknown topic coverage."
      );
    }

    if (
      present.length > 0 &&
      knownMarks.length < present.length
    ) {
      warnings.push(
        "Marks are unavailable for some appearances."
      );
    }

    if (
      knownCount > 0 &&
      present.length === 0
    ) {
      warnings.push(
        "Historical absence does not establish " +
        "syllabus exclusion."
      );
    }

    return {
      topicId: topic.topicId,
      title: topic.title,

      totalPapers: input.papers.length,

      knownPaperCount: knownCount,

      appearances: present.length,
      absences: absent.length,
      unknownPaperCount: unknown.length,

      appearanceRate,

      observedMarks: knownMarks,

      totalObservedMarks:
        knownMarks.length > 0
          ? round(totalObservedMarks)
          : null,

      averageMarksWhenPresent:
        knownMarks.length > 0
          ? round(
              totalObservedMarks /
              knownMarks.length
            )
          : null,

      yearsAppeared: [
        ...new Set(
          present.map(item => item.year)
        ),
      ].sort((a, b) => a - b),

      historicalPattern:
        knownCount === 0
          ? "insufficient_evidence"
          : present.length === 0
            ? "not_observed"
            : present.length >= 2
              ? "recurring"
              : "observed_once",

      rankingEvidence:
        knownCount === 0
          ? null
          : {
              papersReviewed: knownCount,
              appearances: present.length,
              observedMarks: knownMarks,

              sources: observations
                .filter(
                  item => item.status !== "unknown"
                )
                .map(item => item.sourceReference),
            },

      observations,

      warnings,
    };
  });

  return {
    examContext: input.examContext,

    totalPapers: input.papers.length,

    completelyReviewedPapers:
      input.papers.filter(
        paper => paper.reviewStatus === "complete"
      ).length,

    partiallyReviewedPapers:
      input.papers.filter(
        paper => paper.reviewStatus === "partial"
      ).length,

    totalTopics: input.topics.length,

    topicAnalysis,

    limitations: [
      "Historical appearance rates are not exam probabilities.",
      "Unknown observations are excluded from appearance-rate calculations.",
      "Historical absence does not establish syllabus exclusion.",
      "Observed marks are not guaranteed obtainable marks.",
      "Optional questions may affect available marks.",
      "Topic classification depends on extracted evidence.",
    ],
  };
}
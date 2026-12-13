import { z } from "zod";

const nonEmpty = z.string().trim().min(1);

export const syllabusTopicSchema = z.object({
  topicId: nonEmpty,
  unitId: nonEmpty,
  title: nonEmpty,
  aliases: z.array(nonEmpty).default([]),
  evidenceIds: z.array(nonEmpty).min(1),
});

export const studentTopicSchema = z.object({
  chapterId: nonEmpty,
  title: nonEmpty,

  concepts: z.array(nonEmpty).default([]),

  materialStatus: z.enum([
    "complete",
    "partial",
    "missing",
    "unreadable",
    "unknown",
  ]),

  mastery: z.number().min(0).max(1).nullable(),
});

export const syllabusMappingInputSchema = z.object({
  syllabusTopics: z.array(
    syllabusTopicSchema
  ).min(1),

  studentTopics: z.array(
    studentTopicSchema
  ).min(1),
});

export type SyllabusMappingInput =
  z.input<typeof syllabusMappingInputSchema>;

export function normalizeTopic(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function mapSyllabus(
  rawInput: SyllabusMappingInput,
) {
  const input =
    syllabusMappingInputSchema.parse(rawInput);

  const topicIds = input.syllabusTopics.map(
    topic => topic.topicId
  );

  const chapterIds = input.studentTopics.map(
    chapter => chapter.chapterId
  );

  if (new Set(topicIds).size !== topicIds.length) {
    throw new Error("Duplicate syllabus topic IDs.");
  }

  if (
    new Set(chapterIds).size !== chapterIds.length
  ) {
    throw new Error("Duplicate chapter IDs.");
  }

  const syllabusIndex = input.syllabusTopics.map(
    topic => ({
      ...topic,

      normalizedNames: [
        ...new Set(
          [topic.title, ...topic.aliases]
            .map(normalizeTopic)
            .filter(Boolean)
        ),
      ],
    })
  );

  const mappedTopicIds = new Set<string>();

  const mappings = input.studentTopics.map(
    chapter => {
      const labels = [
        ...new Set(
          [chapter.title, ...chapter.concepts]
            .map(normalizeTopic)
            .filter(Boolean)
        ),
      ];

      const matches = syllabusIndex.filter(
        topic =>
          labels.some(label =>
            topic.normalizedNames.includes(label)
          )
      );

      const ambiguousLabels = labels.filter(
        label =>
          syllabusIndex.filter(topic =>
            topic.normalizedNames.includes(label)
          ).length > 1
      );

      const unmatchedLabels = labels.filter(
        label =>
          !syllabusIndex.some(topic =>
            topic.normalizedNames.includes(label)
          )
      );

      const status =
        ambiguousLabels.length > 0
          ? "ambiguous"
          : matches.length > 0
            ? "matched"
            : "unmapped";

      if (status === "matched") {
        for (const match of matches) {
          mappedTopicIds.add(match.topicId);
        }
      }

      const recommendedActions: string[] = [];

      if (status === "unmapped") {
        recommendedActions.push(
          "Verify the topic against the official syllabus. " +
          "Do not treat missing matches as exclusion."
        );
      }

      if (status === "ambiguous") {
        recommendedActions.push(
          "Resolve competing syllabus matches " +
          "before assigning academic priority."
        );
      }

      if (
        status === "matched" &&
        unmatchedLabels.length > 0
      ) {
        recommendedActions.push(
          "Review unmatched chapter labels or concepts."
        );
      }

      if (
        chapter.materialStatus === "missing" ||
        chapter.materialStatus === "unreadable" ||
        chapter.materialStatus === "unknown"
      ) {
        recommendedActions.push(
          "Recover or verify usable study material."
        );
      }

      if (chapter.materialStatus === "partial") {
        recommendedActions.push(
          "Identify missing sections of study material."
        );
      }

      if (chapter.mastery === null) {
        recommendedActions.push(
          "Run a diagnostic assessment."
        );
      }

      return {
        chapterId: chapter.chapterId,
        title: chapter.title,

        mappingStatus: status,

        syllabusStatus:
          status === "matched"
            ? "confirmed"
            : "unverified",

        matchedTopics: matches.map(topic => ({
          topicId: topic.topicId,
          unitId: topic.unitId,
          title: topic.title,
          evidenceIds: topic.evidenceIds,
        })),

        ambiguousLabels,
        unmatchedLabels,

        materialStatus: chapter.materialStatus,
        mastery: chapter.mastery,

        recommendedActions,
      };
    }
  );

  const uncoveredSyllabusTopics =
    input.syllabusTopics.filter(
      topic => !mappedTopicIds.has(topic.topicId)
    );

  const totalSyllabusTopics =
    input.syllabusTopics.length;

  const mappedSyllabusTopics =
    mappedTopicIds.size;

  const coveragePercentage =
    Math.round(
      (mappedSyllabusTopics /
        totalSyllabusTopics) * 10000
    ) / 100;

  return {
    totalSyllabusTopics,

    totalStudentChapters:
      input.studentTopics.length,

    matchedChapterCount:
      mappings.filter(
        item => item.mappingStatus === "matched"
      ).length,

    ambiguousChapterCount:
      mappings.filter(
        item => item.mappingStatus === "ambiguous"
      ).length,

    unmappedChapterCount:
      mappings.filter(
        item => item.mappingStatus === "unmapped"
      ).length,

    mappedSyllabusTopics,

    coveragePercentage,

    mappings,

    uncoveredSyllabusTopics,

    materialGaps: mappings.filter(
      item =>
        item.materialStatus !== "complete"
    ),

    limitations: [
      "Matching uses normalized titles and supplied aliases.",
      "Unmatched topics are not automatically excluded.",
      "Mapping coverage does not measure student mastery.",
      "Mapping coverage does not establish material completeness.",
      "Semantic aliases require source-grounded review.",
      "Syllabus confirmation assumes trusted input topics.",
    ],
  };
}
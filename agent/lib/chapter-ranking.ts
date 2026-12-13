
import { z } from "zod";

const normalizedScore = z.number().min(0).max(1);

export const chapterSchema = z.object({
  chapterId: z.string().min(1),

  title: z.string().min(1),

  syllabusStatus: z.enum([
    "confirmed",
    "unverified",
    "excluded",
  ]),

  mastery: normalizedScore.nullable(),

  pastPaperEvidence: z.object({
    papersReviewed: z.number().int().nonnegative(),

    appearances: z.number().int().nonnegative(),

    observedMarks: z.array(
      z.number().nonnegative()
    ),

    sources: z.array(z.string()),
  }).nullable(),

  dependencyImportance: normalizedScore.nullable(),

  evidenceConfidence: normalizedScore,

  materialStatus: z.enum([
    "complete",
    "partial",
    "missing",
    "unreadable",
    "unknown",
  ]),

  estimatedStudyMinutes: z
    .number()
    .int()
    .positive()
    .nullable(),

  evidenceNotes: z.array(z.string()),
});

export const chapterRankingInputSchema = z.object({
  chapters: z.array(chapterSchema).min(1),

  availableStudyMinutes: z
    .number()
    .nonnegative(),
});

export type ChapterRankingInput = z.infer<
  typeof chapterRankingInputSchema
>;

const WEIGHTS = {
  syllabus: 0.30,
  examEvidence: 0.25,
  masteryGap: 0.25,
  dependency: 0.10,
  confidence: 0.10,
};

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function rankChapters(
  rawInput: ChapterRankingInput
) {
  const input =
    chapterRankingInputSchema.parse(rawInput);

  const chapterIds = new Set<string>();

  const rankedChapters = input.chapters.map(
    (chapter) => {
      if (chapterIds.has(chapter.chapterId)) {
        throw new Error(
          `Duplicate chapter ID: ${chapter.chapterId}`
        );
      }

      chapterIds.add(chapter.chapterId);

      const warnings: string[] = [];
      const reasons: string[] = [];
      const actions: string[] = [];

      const syllabusScore =
        chapter.syllabusStatus === "confirmed"
          ? 1
          : chapter.syllabusStatus === "unverified"
            ? 0.5
            : 0;

      let examEvidenceScore = 0.5;

      const evidence = chapter.pastPaperEvidence;

      if (evidence !== null) {
        if (
          evidence.appearances >
          evidence.papersReviewed
        ) {
          throw new Error(
            `Invalid past-paper evidence for ${chapter.title}`
          );
        }

        if (
          evidence.papersReviewed === 0 &&
          evidence.observedMarks.length > 0
        ) {
          throw new Error(
            `Marks supplied without reviewed papers: ${chapter.title}`
          );
        }

        if (evidence.papersReviewed > 0) {
          // Smoothed frequency prevents a small sample
          // from producing absolute certainty.
          examEvidenceScore =
            (evidence.appearances + 1) /
            (evidence.papersReviewed + 2);

          reasons.push(
            `Appeared in ${evidence.appearances} of ` +
            `${evidence.papersReviewed} reviewed papers.`
          );

          if (evidence.papersReviewed < 5) {
            warnings.push(
              "Small past-paper sample. " +
              "Historical frequency is not a prediction."
            );
          }

          if (evidence.sources.length === 0) {
            warnings.push(
              "Past-paper source references are missing."
            );
          }
        } else {
          warnings.push(
            "No previous examination papers reviewed."
          );
        }
      } else {
        warnings.push(
          "Past-paper evidence is unknown."
        );
      }

      const masteryGap =
        chapter.mastery === null
          ? 0.5
          : 1 - chapter.mastery;

      if (chapter.mastery === null) {
        actions.push(
          "Run a short diagnostic assessment."
        );
      } else if (chapter.mastery <= 0.3) {
        reasons.push(
          "Student has a substantial knowledge gap."
        );

        actions.push(
          "Study fundamentals and solve guided examples."
        );
      } else if (chapter.mastery >= 0.75) {
        actions.push(
          "Use active recall and independent practice."
        );
      } else {
        actions.push(
          "Revise concepts and solve practice questions."
        );
      }

      const dependencyScore =
        chapter.dependencyImportance ?? 0.5;

      if (chapter.dependencyImportance === null) {
        warnings.push(
          "Prerequisite importance has not been verified."
        );
      }

      if (chapter.syllabusStatus === "confirmed") {
        reasons.push(
          "Confirmed in the official syllabus."
        );
      }

      if (chapter.syllabusStatus === "unverified") {
        warnings.push(
          "Syllabus inclusion is unverified."
        );

        actions.push(
          "Verify against the official syllabus."
        );
      }

      if (chapter.syllabusStatus === "excluded") {
        reasons.push(
          "Confirmed outside the official syllabus."
        );

        actions.push(
          "Do not allocate direct exam preparation " +
          "time unless needed as a prerequisite."
        );
      }

      switch (chapter.materialStatus) {
        case "missing":
          actions.unshift(
            "Recover missing study material."
          );
          break;

        case "unreadable":
          actions.unshift(
            "Request a clearer image or replacement notes."
          );
          break;

        case "partial":
          actions.unshift(
            "Identify and recover missing sections."
          );
          break;

        case "unknown":
          actions.unshift(
            "Check whether study material is available."
          );
          break;
      }

      if (chapter.estimatedStudyMinutes === null) {
        warnings.push(
          "Study duration has not been estimated."
        );
      }

      if (
        chapter.estimatedStudyMinutes !== null &&
        chapter.estimatedStudyMinutes >
          input.availableStudyMinutes
      ) {
        warnings.push(
          "Estimated study duration exceeds " +
          "the entire available study budget."
        );
      }

      const rawPriority =
        100 *
        (
          WEIGHTS.syllabus * syllabusScore +
          WEIGHTS.examEvidence * examEvidenceScore +
          WEIGHTS.masteryGap * masteryGap +
          WEIGHTS.dependency * dependencyScore +
          WEIGHTS.confidence *
            chapter.evidenceConfidence
        );

      const priorityScore = round(
        chapter.syllabusStatus === "excluded"
          ? 0
          : rawPriority
      );

      const priorityBand =
        chapter.syllabusStatus === "excluded"
          ? "excluded"
          : chapter.syllabusStatus === "unverified"
            ? "verify_first"
            : priorityScore >= 75
              ? "critical"
              : priorityScore >= 60
                ? "high"
                : priorityScore >= 40
                  ? "medium"
                  : "low";

      const studyReady =
        chapter.syllabusStatus === "confirmed" &&
        (
          chapter.materialStatus === "complete" ||
          chapter.materialStatus === "partial"
        );

      return {
        chapterId: chapter.chapterId,
        title: chapter.title,
        syllabusStatus: chapter.syllabusStatus,
        priorityScore,
        priorityBand,
        studyReady,
        mastery: chapter.mastery,
        materialStatus: chapter.materialStatus,

        estimatedStudyMinutes:
          chapter.estimatedStudyMinutes,

        evidenceConfidence:
          chapter.evidenceConfidence,

        scoreComponents: {
          syllabus: syllabusScore,
          examEvidence: round(examEvidenceScore),
          masteryGap: round(masteryGap),
          dependency: dependencyScore,
          confidence: chapter.evidenceConfidence,
        },

        reasons,
        warnings,
        recommendedActions: actions,
        evidenceNotes: chapter.evidenceNotes,
        pastPaperEvidence: chapter.pastPaperEvidence,
      };
    }
  );

  const statusOrder = {
    confirmed: 0,
    unverified: 1,
    excluded: 2,
  };

  rankedChapters.sort(
    (a, b) =>
      statusOrder[a.syllabusStatus] -
        statusOrder[b.syllabusStatus] ||
      b.priorityScore - a.priorityScore ||
      a.chapterId.localeCompare(b.chapterId)
  );

  const ranked = rankedChapters.map(
    (chapter, index) => ({
      rank: index + 1,
      ...chapter,
    })
  );

  const confirmed = ranked.filter(
    (chapter) =>
      chapter.syllabusStatus === "confirmed"
  );

  const knownEstimatedMinutes = confirmed.reduce(
    (sum, chapter) =>
      sum + (chapter.estimatedStudyMinutes ?? 0),
    0
  );

  const unknownDurationCount = confirmed.filter(
    (chapter) =>
      chapter.estimatedStudyMinutes === null
  ).length;

  return {
    availableStudyMinutes:
      input.availableStudyMinutes,

    totalChapters: ranked.length,

    confirmedChapters: confirmed.length,

    unverifiedChapters: ranked.filter(
      (chapter) =>
        chapter.syllabusStatus === "unverified"
    ).length,

    excludedChapters: ranked.filter(
      (chapter) =>
        chapter.syllabusStatus === "excluded"
    ).length,

    studyReadyChapters: ranked.filter(
      (chapter) => chapter.studyReady
    ).length,

    knownEstimatedMinutes,

    unknownDurationCount,

    knownTimeShortfallMinutes: Math.max(
      0,
      knownEstimatedMinutes -
        input.availableStudyMinutes
    ),

    rankedChapters: ranked,

    methodology: {
      weights: WEIGHTS,

      unknownScoreDefault: 0.5,

      pastPaperMethod:
        "Smoothed historical frequency: " +
        "(appearances + 1) / (papersReviewed + 2)",

      disclaimer:
        "Priority scores are planning heuristics, " +
        "not probabilities of examination appearance.",
    },
  };
}

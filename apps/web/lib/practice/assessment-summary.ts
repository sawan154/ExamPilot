import type {
  SavedAssessment,
} from "./assessment-storage";

export function summarizeAssessments(
  assessments: SavedAssessment[]
) {
  const ordered = [...assessments].sort(
    (a, b) =>
      Date.parse(a.recordedAt) -
      Date.parse(b.recordedAt)
  );

  const latestByChapter = new Map<
    string,
    SavedAssessment
  >();

  for (const assessment of ordered) {
    latestByChapter.set(
      assessment.chapterId,
      assessment
    );
  }

  const latest = [
    ...latestByChapter.values(),
  ];

  const totalAssessments =
    ordered.length;

  const totalQuestions =
    ordered.reduce(
      (sum, item) =>
        sum + item.totalQuestions,
      0
    );

  const totalMarks =
    ordered.reduce(
      (sum, item) =>
        sum + item.totalMarks,
      0
    );

  const awardedMarks =
    ordered.reduce(
      (sum, item) =>
        sum + item.awardedMarks,
      0
    );

  const averageRawAccuracy =
    totalMarks > 0
      ? awardedMarks / totalMarks
      : null;

  const averageMastery =
    latest.length > 0
      ? latest.reduce(
          (sum, item) =>
            sum + item.updatedMastery,
          0
        ) / latest.length
      : null;

  const averageEvidenceScore =
    latest.length > 0
      ? latest.reduce(
          (sum, item) =>
            sum + item.assessmentScore,
          0
        ) / latest.length
      : null;

  const weakConcepts = latest.flatMap(
    assessment =>
      assessment.weakConcepts.map(concept => ({
        chapterId: assessment.chapterId,

        chapterTitle:
          assessment.chapterTitle,

        concept: concept.concept,

        evidenceScore:
          concept.evidenceScore,

        questionCount:
          concept.questionCount,

        assessmentId:
          assessment.assessmentId,
      }))
  ).sort(
    (a, b) =>
      a.evidenceScore - b.evidenceScore
  );

  const recommendedPracticeMinutes =
    latest.reduce(
      (sum, assessment) =>
        sum +
        (
          assessment.replanRecommended
            ? assessment.remediationEstimateMinutes
            : 0
        ),
      0
    );

  const chapterSummaries = latest.map(
    assessment => {
      const history = ordered.filter(
        item =>
          item.chapterId ===
          assessment.chapterId
      );

      const first = history[0];

      return {
        chapterId: assessment.chapterId,

        chapterTitle:
          assessment.chapterTitle,

        assessmentCount: history.length,

        initialMastery:
          first.previousMastery,

        currentMastery:
          assessment.updatedMastery,

        masteryChange:
          first.previousMastery === null
            ? null
            : assessment.updatedMastery -
              first.previousMastery,

        latestAccuracy:
          assessment.rawAccuracy,

        latestEvidenceScore:
          assessment.assessmentScore,

        evidenceConfidence:
          assessment.evidenceConfidence,

        demonstratedMastery:
          assessment.demonstratedMastery,

        weakConceptCount:
          assessment.weakConcepts.length,

        recommendedPracticeMinutes:
          assessment.replanRecommended
            ? assessment.remediationEstimateMinutes
            : 0,

        latestAssessmentId:
          assessment.assessmentId,

        lastAssessedAt:
          assessment.recordedAt,

        replanRecommended:
          assessment.replanRecommended,
      };
    }
  );

  return {
    totalAssessments,

    totalQuestions,

    totalMarks,

    awardedMarks,

    averageRawAccuracy,

    averageMastery,

    averageEvidenceScore,

    chaptersAssessed: latest.length,

    chaptersWithDemonstratedMastery:
      latest.filter(
        item => item.demonstratedMastery
      ).length,

    chaptersRequiringAttention:
      latest.filter(
        item => item.replanRecommended
      ).length,

    recommendedPracticeMinutes,

    weakConcepts,

    chapterSummaries,

    latestAssessments: latest,

    assessmentTimeline: ordered.map(
      assessment => ({
        assessmentId:
          assessment.assessmentId,

        chapterId:
          assessment.chapterId,

        chapterTitle:
          assessment.chapterTitle,

        recordedAt:
          assessment.recordedAt,

        rawAccuracy:
          assessment.rawAccuracy,

        assessmentScore:
          assessment.assessmentScore,

        updatedMastery:
          assessment.updatedMastery,
      })
    ),

    limitations: [
      "Mastery is a heuristic estimate.",
      "Only assessed chapters contribute to average mastery.",
      "Repeated questions may introduce memorization bias.",
      "Recommended practice time is not automatically added to the timetable.",
      "Assessment history does not establish examination readiness.",
    ],
  };
}

export type AssessmentSummary = ReturnType<
  typeof summarizeAssessments
>;
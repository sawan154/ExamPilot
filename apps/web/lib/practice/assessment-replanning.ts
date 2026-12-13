import type {
  SavedAssessment,
} from "./assessment-storage";

import type {
  ReplanDraft,
} from "../planning/replan-types";

import type {
  SavedPlanVersion,
} from "../planning/plan-types";

export const MINIMUM_ASSESSMENT_CONFIDENCE = 0.5;

export function getEligibleAssessments(
  assessments: SavedAssessment[],
  sourcePlan: SavedPlanVersion,
  draft: ReplanDraft
): SavedAssessment[] {
  const chapterIds = new Set(
    draft.chapters
      .filter(chapter =>
        chapter.syllabusStatus !== "excluded"
      )
      .map(chapter => chapter.chapterId)
  );

  const consumedIds = new Set([
    ...(sourcePlan.replanContext
      ?.consumedAssessmentIds ?? []),
    ...(draft.importedAssessmentIds ?? []),
  ]);

  const trackingStartedAt = Date.parse(
    sourcePlan.replanContext
      ?.assessmentTrackingStartedAt ??
    sourcePlan.createdAt
  );

  const latestByChapter = new Map<
    string,
    SavedAssessment
  >();

  const ordered = [...assessments].sort(
    (a, b) =>
      Date.parse(b.recordedAt) -
      Date.parse(a.recordedAt)
  );

  for (const assessment of ordered) {
    if (!chapterIds.has(assessment.chapterId)) {
      continue;
    }

    if (
      assessment.evidenceConfidence <
      MINIMUM_ASSESSMENT_CONFIDENCE
    ) {
      continue;
    }

    if (
      Date.parse(assessment.recordedAt) <=
      trackingStartedAt
    ) {
      continue;
    }

    if (latestByChapter.has(assessment.chapterId)) {
      continue;
    }

    // Consider the newest qualifying assessment first.
    // Older results must not overwrite newer mastery.
    latestByChapter.set(
      assessment.chapterId,
      assessment
    );
  }

  return [...latestByChapter.values()].filter(
    assessment =>
      !consumedIds.has(assessment.assessmentId)
  );
}

export function importAssessmentEvidence(
  draft: ReplanDraft,
  assessments: SavedAssessment[]
): ReplanDraft {
  const importedIds = new Set(
    draft.importedAssessmentIds ?? []
  );

  const latestByChapter = new Map<
    string,
    SavedAssessment
  >();

  const ordered = [...assessments].sort(
    (a, b) =>
      Date.parse(b.recordedAt) -
      Date.parse(a.recordedAt)
  );

  for (const assessment of ordered) {
    if (
      assessment.evidenceConfidence <
      MINIMUM_ASSESSMENT_CONFIDENCE
    ) {
      continue;
    }

    if (!latestByChapter.has(assessment.chapterId)) {
      latestByChapter.set(
        assessment.chapterId,
        assessment
      );
    }
  }

  const chapters = draft.chapters.map(chapter => {
    const assessment = latestByChapter.get(
      chapter.chapterId
    );

    if (
      !assessment ||
      chapter.syllabusStatus === "excluded" ||
      importedIds.has(assessment.assessmentId)
    ) {
      return chapter;
    }

    importedIds.add(assessment.assessmentId);

    return {
      ...chapter,

      mastery: assessment.updatedMastery,

      additionalPracticeMinutes: Math.max(
        chapter.additionalPracticeMinutes,

        assessment.replanRecommended
          ? assessment.remediationEstimateMinutes
          : 0
      ),
    };
  });

  return {
    ...draft,

    reason:
      draft.reason.trim() ||
      "Revise study priorities using recent assessment evidence.",

    importedAssessmentIds: [...importedIds],

    chapters,
  };
}
import {
  progressEventSchema,
  masteryRecordSchema,
  progressLedgerSchema,
  type ProgressLedger,
  type ProgressEvent,
  type MasteryRecord,
} from "./progress-schema.ts";

export function createEmptyProgress(): ProgressLedger {
  return {
    version: 1,
    events: [],
    assessments: [],
  };
}

export function recordProgressEvent(
  rawLedger: ProgressLedger,
  rawEvent: ProgressEvent,
) {
  const ledger = progressLedgerSchema.parse(rawLedger);
  const event = progressEventSchema.parse(rawEvent);

  const existing = ledger.events.find(
    (item) => item.eventId === event.eventId,
  );

  if (existing) {
    if (JSON.stringify(existing) !== JSON.stringify(event)) {
      throw new Error(
        "Progress event ID already exists with different data.",
      );
    }

    return {
      ledger,
      duplicate: true,
    };
  }

  if (Date.parse(event.completedAt) > Date.now()) {
    throw new Error(
      "Future preparation cannot be recorded as completed.",
    );
  }

  return {
    ledger: {
      ...ledger,
      events: [...ledger.events, event],
    },
    duplicate: false,
  };
}

export function recordMasteryAssessment(
  rawLedger: ProgressLedger,
  rawAssessment: MasteryRecord,
) {
  const ledger = progressLedgerSchema.parse(rawLedger);

  const assessment =
    masteryRecordSchema.parse(rawAssessment);

  const existing = ledger.assessments.find(
    (item) =>
      item.assessmentId === assessment.assessmentId,
  );

  if (existing) {
    if (
      JSON.stringify(existing) !==
      JSON.stringify(assessment)
    ) {
      throw new Error(
        "Assessment ID already exists with different data.",
      );
    }

    return {
      ledger,
      duplicate: true,
    };
  }

  if (Date.parse(assessment.assessedAt) > Date.now()) {
    throw new Error(
      "Future assessments cannot be recorded as completed.",
    );
  }

  return {
    ledger: {
      ...ledger,
      assessments: [
        ...ledger.assessments,
        assessment,
      ],
    },
    duplicate: false,
  };
}

export function summarizeProgress(
  rawLedger: ProgressLedger,
) {
  const ledger = progressLedgerSchema.parse(rawLedger);

  const chapterIds = new Set([
    ...ledger.events.map((event) => event.chapterId),
    ...ledger.assessments.map(
      (assessment) => assessment.chapterId,
    ),
  ]);

  const chapters = [...chapterIds].map((chapterId) => {
    const events = ledger.events.filter(
      (event) => event.chapterId === chapterId,
    );

    const assessments = ledger.assessments
      .filter(
        (assessment) =>
          assessment.chapterId === chapterId,
      )
      .sort(
        (a, b) =>
          Date.parse(b.assessedAt) -
          Date.parse(a.assessedAt),
      );

    const latestAssessment = assessments[0];

    const sumMinutes = (
      kinds: ProgressEvent["kind"][],
    ) =>
      events
        .filter((event) => kinds.includes(event.kind))
        .reduce(
          (sum, event) => sum + event.completedMinutes,
          0,
        );

    return {
      chapterId,

      chapterTitle:
        latestAssessment?.chapterTitle ??
        events[0]?.chapterTitle ??
        chapterId,

      completedLearningMinutes:
        sumMinutes(["study", "practice"]),

      completedPreparationMinutes:
        sumMinutes([
          "diagnostic",
          "material_recovery",
          "syllabus_verification",
        ]),

      completedRevisionMinutes:
        sumMinutes(["revision"]),

      totalCompletedMinutes:
        events.reduce(
          (sum, event) => sum + event.completedMinutes,
          0,
        ),

      mastery:
        latestAssessment?.updatedMastery ?? null,

      evidenceConfidence:
        latestAssessment?.evidenceConfidence ?? null,

      weakConcepts:
        latestAssessment?.weakConcepts ?? [],

      latestAssessmentId:
        latestAssessment?.assessmentId ?? null,

      latestRecommendedPracticeMinutes:
        latestAssessment?.additionalPracticeMinutes ?? 0,

      assessmentCount: assessments.length,

      completedEventCount: events.length,
    };
  });

  return {
    totalCompletedEvents: ledger.events.length,

    totalAssessments: ledger.assessments.length,

    totalCompletedMinutes:
      ledger.events.reduce(
        (sum, event) => sum + event.completedMinutes,
        0,
      ),

    chapters,
  };
}
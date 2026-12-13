import type {
  ReplanInput,
} from "../../../../agent/lib/replanner";

import type {
  Chapter,
} from "./planning-types";

import type {
  SavedPlanVersion,
} from "./plan-types";

import type {
  ReplanDraft,
  FreeWindow,
  ChapterProgress,
  ChapterUpdate,
} from "./replan-types";

import {
  calculateRemainingTime,
} from "./remaining-time";

type BuildRequestInput = {
  sourcePlan: SavedPlanVersion;
  chapters: Chapter[];
  freeWindows: FreeWindow[];
  reservedBufferMinutes: number;
  draft: ReplanDraft;
};

export function buildReplanRequest(
  input: BuildRequestInput
) {
  const {
  sourcePlan,
  draft,
} = input;

const previousContext =
  sourcePlan.replanContext;

const chapters =
  previousContext?.chapters ??
  input.chapters;

if (
  previousContext &&
  Date.parse(draft.effectiveFrom) <
    Date.parse(previousContext.replanFrom)
) {
  throw new Error(
    "Replanning cannot begin before " +
    "the previous revision."
  );
}

  const reason = draft.reason.trim();

  if (!reason) {
    throw new Error(
      "Explain why the study plan needs to change."
    );
  }

  if (chapters.length === 0) {
    throw new Error("No chapters available.");
  }

  const chapterIds = new Set(
    chapters.map(chapter => chapter.chapterId)
  );

  const draftMap = new Map(
    draft.chapters.map(chapter => [
      chapter.chapterId,
      chapter,
    ])
  );

  if (draftMap.size !== draft.chapters.length) {
    throw new Error("Duplicate chapter updates.");
  }

  for (const chapterId of draftMap.keys()) {
    if (!chapterIds.has(chapterId)) {
      throw new Error("Unknown chapter update.");
    }
  }

  const remainingTime = calculateRemainingTime({
  freeWindows:
    previousContext?.freeWindows ??
    input.freeWindows,

  effectiveFrom:
    draft.effectiveFrom,

  unexpectedLostMinutes:
    draft.unexpectedLostMinutes,

  reservedBufferMinutes:
    previousContext?.reservedBufferMinutes ??
    input.reservedBufferMinutes,
});

if (
  remainingTime.remainingAvailableStudyMinutes >
  sourcePlan.plan.summary.availableStudyMinutes
) {
  throw new Error(
    "Replanning cannot increase the " +
    "previously available study budget."
  );
}

  const progress: ChapterProgress[] = [];
  const updates: ChapterUpdate[] = [];

  for (const chapter of chapters) {
    const edited = draftMap.get(chapter.chapterId);

    if (!edited) {
      throw new Error(
        `Missing replanning data for ${chapter.title}.`
      );
    }

    const savedProgress =
  previousContext?.progress.find(
    item => item.chapterId === chapter.chapterId
  );

if (savedProgress) {
  if (
    edited.completedLearningMinutes <
    savedProgress.completedLearningMinutes
  ) {
    throw new Error(
      `${chapter.title}: completed learning ` +
      "cannot be lower than previously saved progress."
    );
  }

  if (
    edited.completedPreparationMinutes <
    savedProgress.completedPreparationMinutes
  ) {
    throw new Error(
      `${chapter.title}: completed preparation ` +
      "cannot be lower than previously saved progress."
    );
  }
}

    const minuteValues = [
      edited.completedLearningMinutes,
      edited.completedPreparationMinutes,
      edited.additionalPracticeMinutes,
    ];

    if (
      minuteValues.some(value =>
        !Number.isInteger(value) || value < 0
      )
    ) {
      throw new Error(
        `Invalid progress minutes for ${chapter.title}.`
      );
    }

    if (
      edited.mastery !== null &&
      (
        !Number.isFinite(edited.mastery) ||
        edited.mastery < 0 ||
        edited.mastery > 1
      )
    ) {
      throw new Error(
        `Invalid mastery for ${chapter.title}.`
      );
    }

    if (
      edited.mastery === null &&
      chapter.mastery !== null
    ) {
      throw new Error(
        `${chapter.title}: the current replanning ` +
        "engine cannot reset known mastery to unknown."
      );
    }

    progress.push({
      chapterId: chapter.chapterId,
      completedLearningMinutes:
        edited.completedLearningMinutes,
      completedPreparationMinutes:
        edited.completedPreparationMinutes,
    });

    const update: ChapterUpdate = {
      chapterId: chapter.chapterId,
      additionalPracticeMinutes:
        edited.additionalPracticeMinutes,
      reason,
    };

    let changed =
      edited.additionalPracticeMinutes > 0;

    if (
      edited.mastery !== null &&
      edited.mastery !== chapter.mastery
    ) {
      update.updatedMastery = edited.mastery;
      changed = true;
    }

    if (
      edited.materialStatus !==
      chapter.materialStatus
    ) {
      update.materialStatus =
        edited.materialStatus;

      changed = true;
    }

    if (
      edited.syllabusStatus !==
      chapter.syllabusStatus
    ) {
      update.syllabusStatus =
        edited.syllabusStatus;

      changed = true;
    }

    if (changed) {
      updates.push(update);
    }
  }

  const request: ReplanInput = {
    reason,

    previousAvailableStudyMinutes:
      sourcePlan.plan.summary.availableStudyMinutes,

    remainingAvailableStudyMinutes:
      remainingTime.remainingAvailableStudyMinutes,

    reservedBufferMinutes:
      remainingTime.reservedBufferMinutes,

    freeWindows:
      remainingTime.freeWindows,

    chapters,
    progress,
    updates,

    sessionMinutes:
      sourcePlan.preferences.sessionMinutes,

    breakMinutes:
      sourcePlan.preferences.breakMinutes,

    revisionFraction:
      sourcePlan.preferences.revisionPercent / 100,

    defaultChapterMinutes:
      sourcePlan.preferences.defaultChapterMinutes,
  };

  return {
    request,
    remainingTime,
  };
}
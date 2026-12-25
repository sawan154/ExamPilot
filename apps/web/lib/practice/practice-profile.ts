import { readExamResult } from "@/lib/exam-pilot/profile-workspace";
import {
  
} from "../exam-pilot/profile-result";

import type {
  ProfileResult,
} from "../exam-pilot/profile-result";

import {
  getPlanningProfileKey,
  loadChapters,
} from "../planning/planning-storage";

import {
  loadPlanningState,
  createPlanningSnapshot,
} from "../planning/plan-storage";

import {
  getLatestChapterAssessment,
} from "./assessment-storage";

export function getPracticeProfile() {
  const raw = readExamResult();

  if (!raw) return null;

  const result = JSON.parse(raw) as ProfileResult;

  if (
    result.ok !== true ||
    !result.profile ||
    typeof result.profile.studentName !== "string" ||
    typeof result.profile.subject !== "string" ||
    !Number.isFinite(
      Date.parse(result.profile.examTime)
    )
  ) {
    throw new Error(
      "Invalid saved student profile."
    );
  }

  return {
    profileKey: getPlanningProfileKey(result),
    studentName: result.profile.studentName,
    subject: result.profile.subject,
    result,
  };
}

export function resolvePreviousMastery(
  chapterId: string
) {
  const profile = getPracticeProfile();

  if (!profile) {
    return {
      mastery: null,
      source: "unknown" as const,
    };
  }

  const assessment = getLatestChapterAssessment(
    profile.profileKey,
    chapterId
  );

  const chapters = loadChapters(
    profile.profileKey
  );

  const state = loadPlanningState(
    profile.profileKey
  );

  const snapshot = createPlanningSnapshot(
    profile.result,
    chapters
  );

  const activePlan = state.versions.find(
    item =>
      item.planId === state.activePlanId &&
      item.inputSnapshot === snapshot
  );

  const revisedChapter =
    activePlan?.replanContext?.chapters.find(
      item => item.chapterId === chapterId
    );

  if (
    assessment &&
    (
      !activePlan?.replanContext ||
      Date.parse(assessment.recordedAt) >=
        Date.parse(activePlan.createdAt)
    )
  ) {
    return {
      mastery: assessment.updatedMastery,
      source: "assessment" as const,
    };
  }

  if (
    revisedChapter &&
    revisedChapter.mastery !== null
  ) {
    return {
      mastery: revisedChapter.mastery,
      source: "active_plan" as const,
    };
  }

  if (assessment) {
    return {
      mastery: assessment.updatedMastery,
      source: "assessment" as const,
    };
  }

  const chapter = chapters.find(
    item => item.chapterId === chapterId
  );

  if (
    chapter &&
    chapter.mastery !== null
  ) {
    return {
      mastery: chapter.mastery,
      source: "chapter_collection" as const,
    };
  }

  return {
    mastery: null,
    source: "unknown" as const,
  };
}
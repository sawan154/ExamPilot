import { studyStorage } from "../exam-pilot/study-sync";
import { z } from "zod";

import {
  chapterSchema,
} from "../../../../agent/lib/chapter-ranking";

import type {
  Chapter,
  SavedChapterCollection,
} from "./planning-types";

import type {
  ProfileResult,
} from "@/lib/exam-pilot/profile-result";

const STORAGE_PREFIX =
  "exam-pilot.planning.chapters.v1:";

const MAX_CHAPTERS = 100;

const collectionSchema = z.object({
  version: z.literal(1),
  profileKey: z.string(),
  chapters: z.array(chapterSchema).max(MAX_CHAPTERS),
  updatedAt: z.iso.datetime(),
});

export function getPlanningProfileKey(
  result: ProfileResult
): string {
  return JSON.stringify([
    result.profile.studentName,
    result.profile.subject,
    result.profile.examTime,
  ]);
}

function storageKey(profileKey: string) {
  return STORAGE_PREFIX + encodeURIComponent(profileKey);
}

function validateChapters(chapters: Chapter[]) {
  const ids = new Set<string>();

  for (const chapter of chapters) {
    if (ids.has(chapter.chapterId)) {
      throw new Error("Duplicate chapter identifier.");
    }

    ids.add(chapter.chapterId);

    const evidence = chapter.pastPaperEvidence;

    if (
      evidence &&
      evidence.appearances > evidence.papersReviewed
    ) {
      throw new Error(
        `${chapter.title}: appearances exceed reviewed papers.`
      );
    }

    if (
      evidence &&
      evidence.appearances === 0 &&
      evidence.observedMarks.length > 0
    ) {
      throw new Error(
        `${chapter.title}: marks supplied without an appearance.`
      );
    }
  }
}

export function loadChapters(
  profileKey: string
): Chapter[] {
  const raw = studyStorage.getItem(
    storageKey(profileKey)
  );

  if (!raw) return [];

  const parsed = collectionSchema.parse(
    JSON.parse(raw)
  );

  if (parsed.profileKey !== profileKey) {
    throw new Error("Saved chapter profile mismatch.");
  }

  validateChapters(parsed.chapters);

  return parsed.chapters;
}

export function saveChapters(
  profileKey: string,
  chapters: Chapter[]
): SavedChapterCollection {
  const collection = collectionSchema.parse({
    version: 1,
    profileKey,
    chapters,
    updatedAt: new Date().toISOString(),
  });

  validateChapters(collection.chapters);

  studyStorage.setItem(
    storageKey(profileKey),
    JSON.stringify(collection)
  );

  return collection;
}
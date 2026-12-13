import type {
  PracticeChapter,
  PracticeSession,
  PracticeAssistance,
  PracticeResult,
  PracticeAnswer,
} from "./practice-types";

async function request<T>(
  path: string,
  body?: unknown
): Promise<T> {
  const response = await fetch(
    `/api/practice/${path}`,
    {
      method: body === undefined ? "GET" : "POST",

      cache: "no-store",

      headers: {
        "Content-Type": "application/json",
      },

      ...(body === undefined
        ? {}
        : {
            body: JSON.stringify(body),
          }),
    }
  );

  const result = await response.json();

  if (!response.ok || result.success === false) {
    throw new Error(
      result.error ?? "Practice request failed."
    );
  }

  return result as T;
}

export async function loadPracticeChapters() {
  const result = await request<{
    chapters: PracticeChapter[];
  }>("questions");

  return result.chapters;
}

export function createPracticeSession(
  chapterId: string,
  previousMastery: number | null
) {
  return request<PracticeSession>(
    "session",
    {
      chapterId,
      previousMastery,
    }
  );
}

export function requestPracticeAssistance(
  assessmentId: string,
  questionId: string,
  kind: "hint" | "solution"
) {
  return request<PracticeAssistance>(
    "assistance",
    {
      assessmentId,
      questionId,
      kind,
    }
  );
}

export function evaluatePracticeSession(
  assessmentId: string,
  answers: PracticeAnswer[]
) {
  return request<PracticeResult>(
    "evaluate",
    {
      assessmentId,
      answers,
    }
  );
}
import type {
  startAssessment,
  revealAssistance,
  submitAssessment,
} from "../../../../agent/lib/practice/assessment-session";

import type {
  getPracticeChapters,
} from "../../../../agent/lib/practice/question-bank";

export type PracticeChapter =
  ReturnType<typeof getPracticeChapters>[number];

export type PracticeSession =
  ReturnType<typeof startAssessment>;

export type PracticeAssistance =
  ReturnType<typeof revealAssistance>;

export type PracticeResult =
  ReturnType<typeof submitAssessment>;

export type AnswerValue =
  string | number | null;

export type AssistanceLevel =
  "independent" | "hint" | "solution";

export type PracticeAnswer = {
  questionId: string;
  answer: AnswerValue;
};
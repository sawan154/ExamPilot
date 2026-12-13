import { NextRequest, NextResponse } from "next/server";

import {
  getPracticeChapters,
  getPracticeQuestions,
  QUESTION_BANK_VERSION,
} from "../../../../../../agent/lib/practice/question-bank";

import {
  toPublicQuestion,
} from "../../../../../../agent/lib/practice/question-schema";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const chapterId =
      request.nextUrl.searchParams
        .get("chapterId")
        ?.trim();

    if (!chapterId) {
      return NextResponse.json({
        success: true,

        bankVersion: QUESTION_BANK_VERSION,

        chapters: getPracticeChapters(),

        source: "curated_demo",

        requiresAI: false,
      });
    }

    const questions =
      getPracticeQuestions(chapterId);

    if (questions.length === 0) {
      return NextResponse.json(
        {
          success: false,

          error:
            "No curated questions are available " +
            "for this chapter.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,

      bankVersion: QUESTION_BANK_VERSION,

      chapterId,

      chapterTitle: questions[0].chapterTitle,

      questionCount: questions.length,

      maximumMarks: questions.reduce(
        (sum, question) =>
          sum + question.maximumMarks,
        0
      ),

      questions: questions.map(toPublicQuestion),

      source: "curated_demo",

      requiresAI: false,
    });

  } catch (error) {
    console.error(
      "Practice question retrieval failed:",
      error
    );

    return NextResponse.json(
      {
        success: false,

        error: "Unable to retrieve practice questions.",
      },
      { status: 500 }
    );
  }
}
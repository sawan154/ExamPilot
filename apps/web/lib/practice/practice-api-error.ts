import { NextResponse } from "next/server";
import { ZodError } from "zod";

import {
  PracticeSessionError,
} from "../../../../agent/lib/practice/assessment-session";

export function practiceApiError(error: unknown) {
  if (error instanceof PracticeSessionError) {
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: error.status }
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid practice request.",
        issues: error.issues,
      },
      { status: 400 }
    );
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid JSON request.",
      },
      { status: 400 }
    );
  }

  console.error("Practice API error:", error);

  return NextResponse.json(
    {
      success: false,
      error: "Unable to process practice request.",
    },
    { status: 500 }
  );
}
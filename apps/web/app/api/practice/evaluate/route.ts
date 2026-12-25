import { NextRequest, NextResponse } from "next/server";

import {
  submitStoredAssessment,
} from "../../../../../../agent/lib/practice/assessment-session";

import {
  practiceApiError,
} from "../../../../lib/practice/practice-api-error";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const input = await request.json();

    const evaluation = await submitStoredAssessment(input);

    return NextResponse.json({
      success: true,
      ...evaluation,
    });
  } catch (error) {
    return practiceApiError(error);
  }
}
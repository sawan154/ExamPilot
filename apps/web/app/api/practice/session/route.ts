import { NextRequest, NextResponse } from "next/server";

import {
  startAssessment,
} from "../../../../../../agent/lib/practice/assessment-session";

import {
  practiceApiError,
} from "../../../../lib/practice/practice-api-error";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const input = await request.json();

    const session = startAssessment(input);

    return NextResponse.json(
      {
        success: true,
        ...session,
      },
      { status: 201 }
    );
  } catch (error) {
    return practiceApiError(error);
  }
}
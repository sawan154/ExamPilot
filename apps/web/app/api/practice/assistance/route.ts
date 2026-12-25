import { NextRequest, NextResponse } from "next/server";

import {
  revealStoredAssistance,
} from "../../../../../../agent/lib/practice/assessment-session";

import {
  practiceApiError,
} from "../../../../lib/practice/practice-api-error";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const input = await request.json();

    const assistance = await revealStoredAssistance(input);

    return NextResponse.json({
      success: true,
      ...assistance,
    });
  } catch (error) {
    return practiceApiError(error);
  }
}
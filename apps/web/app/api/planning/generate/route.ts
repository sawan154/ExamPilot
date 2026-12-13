import { NextResponse } from "next/server";

import {
  studyPlanInputSchema,
  generateStudyPlan,
} from "../../../../../../agent/lib/study-planner";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const parsed = studyPlanInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid study planning input.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const plan = generateStudyPlan(parsed.data);

    return NextResponse.json({
      ok: true,
      plan,
      metadata: {
        calculationMode: "deterministic",
        aiUsed: false,
        calculatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Study plan generation failed.",
      },
      { status: 400 }
    );
  }
}

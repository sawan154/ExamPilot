import { NextResponse } from "next/server";

import {
  replanInputSchema,
  replanStudy,
} from "../../../../../../agent/lib/replanner";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const parsed = replanInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid replanning input.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const replan = replanStudy(parsed.data);

    return NextResponse.json({
      ok: true,
      replan,
      metadata: {
        calculationMode: "deterministic",
        aiUsed: false,
        progressSource: "explicit-input",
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
            : "Adaptive replanning failed.",
      },
      { status: 400 }
    );
  }
}

import { NextResponse } from "next/server";

import {
  chapterRankingInputSchema,
  rankChapters,
} from "../../../../../../agent/lib/chapter-ranking";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const parsed = chapterRankingInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid chapter ranking input.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const ranking = rankChapters(parsed.data);

    return NextResponse.json({
      ok: true,
      ranking,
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
            : "Chapter ranking failed.",
      },
      { status: 400 }
    );
  }
}

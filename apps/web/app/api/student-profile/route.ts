import { NextResponse } from "next/server";
import { ZodError } from "zod";

import {
  studentProfileSchema,
} from "@/lib/exam-pilot/student-profile";

import {
  calculateMarks,
} from "../../../../../agent/lib/marks";

import {
  calculateAvailableTime,
} from "../../../../../agent/lib/available-time";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();

    const profile = studentProfileSchema.parse(body);

    const marks = calculateMarks({
      internalObtained: profile.internalObtained,

      internalMaximum: profile.internalMaximum,

      externalMaximum: profile.externalMaximum,

      passingTotal: profile.passingTotal,

      targetTotal: profile.targetTotal,

      externalPassingMinimum:
        profile.externalPassingMinimum,
    });

    const time = calculateAvailableTime({
      currentTime: profile.currentTime,

      examTime: profile.examTime,

      commitments: profile.commitments,

      additionalBufferMinutes:
        profile.additionalBufferMinutes,
    });

    const warnings = [...time.warnings];

    if (!marks.passingPossible) {
      warnings.push(
        "Passing is mathematically impossible " +
        "under the supplied marking rules."
      );
    }

    if (!marks.targetPossible) {
      warnings.push(
        "The requested target exceeds the " +
        "maximum achievable total."
      );
    }

    if (profile.targetTotal < profile.passingTotal) {
      warnings.push(
        "The target is below the passing requirement. " +
        "The calculated target requirement therefore " +
        "uses at least the passing threshold."
      );
    }

    return NextResponse.json({
      ok: true,

      profile,

      marks,

      time,

      warnings,

      metadata: {
        calculationMode: "deterministic",

        aiUsed: false,

        calculatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,

          error: "Invalid student profile.",

          details: error.issues.map((issue) => ({
            field: issue.path.join("."),

            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    if (
      error instanceof Error &&
      error.name === "SyntaxError"
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid JSON request.",
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        ok: false,

        error:
          error instanceof Error
            ? error.message
            : "Unable to calculate student profile.",
      },
      { status: 400 },
    );
  }
}
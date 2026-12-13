
import { z } from "zod";

export const marksInputSchema = z.object({
  internalObtained: z.number().finite().nonnegative(),
  internalMaximum: z.number().finite().nonnegative(),
  externalMaximum: z.number().finite().positive(),
  passingTotal: z.number().finite().nonnegative(),
  targetTotal: z.number().finite().nonnegative(),
  externalPassingMinimum: z.number().finite().nonnegative().optional(),
});

export type MarksInput = z.infer<typeof marksInputSchema>;

export function calculateMarks(rawInput: MarksInput) {
  const input = marksInputSchema.parse(rawInput);

  const {
    internalObtained,
    internalMaximum,
    externalMaximum,
    passingTotal,
    targetTotal,
    externalPassingMinimum,
  } = input;

  const totalMaximum = internalMaximum + externalMaximum;

  if (internalObtained > internalMaximum) {
    throw new Error(
      "Obtained internal marks cannot exceed maximum internal marks."
    );
  }

  if (passingTotal > totalMaximum) {
    throw new Error(
      "Passing marks cannot exceed total maximum marks."
    );
  }

  if (targetTotal > totalMaximum) {
    throw new Error(
      "Target marks cannot exceed total maximum marks."
    );
  }

  if (
    externalPassingMinimum !== undefined &&
    externalPassingMinimum > externalMaximum
  ) {
    throw new Error(
      "External passing minimum cannot exceed external maximum marks."
    );
  }

  const round = (value: number) =>
    Math.round(value * 100) / 100;

  const requiredToPass = Math.max(
    0,
    passingTotal - internalObtained,
    externalPassingMinimum ?? 0
  );

  const requiredForTarget = Math.max(
    requiredToPass,
    targetTotal - internalObtained
  );

  const maximumAchievableTotal =
    internalObtained + externalMaximum;

  return {
    internalObtained,
    internalMaximum,
    externalMaximum,
    totalMaximum,
    passingTotal,
    targetTotal,

    requiredToPass: round(requiredToPass),

    requiredForTarget: round(requiredForTarget),

    passingExternalPercentage: round(
      (requiredToPass / externalMaximum) * 100
    ),

    targetExternalPercentage: round(
      (requiredForTarget / externalMaximum) * 100
    ),

    maximumAchievableTotal: round(
      maximumAchievableTotal
    ),

    passingPossible:
      requiredToPass <= externalMaximum,

    targetPossible:
      requiredForTarget <= externalMaximum,

    additionalMarksBeyondPassing: round(
      requiredForTarget - requiredToPass
    ),

    assumptions:
      externalPassingMinimum === undefined
        ? [
            "Internal and external marks are directly added.",
            "No separate external passing minimum was supplied.",
            "Confirm the official examination passing rules.",
          ]
        : [
            "Internal and external marks are directly added.",
            "The supplied external passing minimum is enforced.",
          ],
  };
}

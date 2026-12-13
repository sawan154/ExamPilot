import { defineTool } from "eve/tools";
import { z } from "zod";

import {
  replanStudy,
  replanInputSchema,
} from "../lib/replanner.ts";

import {
  summarizeProgress,
} from "../lib/progress/progress-engine.ts";

import {
  progressState,
} from "../lib/progress/progress-state.ts";

const inputSchema = replanInputSchema.extend({
  useStoredProgress: z.boolean().default(true),
});

export default defineTool({
  description:
    "Adapt an existing examination preparation plan " +
    "after lost time, changed commitments, quiz results, " +
    "material recovery or syllabus verification. " +
    "Retrieve recorded progress and mastery when enabled. " +
    "Preserve completed work and schedule remaining work. " +
    "Use newly calculated study windows and budgets.",

  inputSchema,

  availableInSubagents: false,

  async execute(input) {
    const {
      useStoredProgress,
      ...replanInput
    } = input;

    if (!useStoredProgress) {
      return {
        ...replanStudy(replanInput),

        progressSource:
          "explicit-input",
      };
    }

    const stored = summarizeProgress(
      progressState.get(),
    );

    const storedByChapter = new Map(
      stored.chapters.map(
        (chapter) => [
          chapter.chapterId,
          chapter,
        ],
      ),
    );

    const explicitProgress = new Map(
      replanInput.progress.map(
        (item) => [
          item.chapterId,
          item,
        ],
      ),
    );

    const explicitUpdates = new Map(
      replanInput.updates.map(
        (item) => [
          item.chapterId,
          item,
        ],
      ),
    );

    const progress = replanInput.chapters.map(
      (chapter) => {
        const saved = storedByChapter.get(
          chapter.chapterId,
        );

        const explicit = explicitProgress.get(
          chapter.chapterId,
        );

        return {
          chapterId: chapter.chapterId,

          completedLearningMinutes: Math.max(
            saved?.completedLearningMinutes ?? 0,
            explicit?.completedLearningMinutes ?? 0,
          ),

          completedPreparationMinutes: Math.max(
            saved?.completedPreparationMinutes ?? 0,
            explicit?.completedPreparationMinutes ?? 0,
          ),
        };
      },
    );

    const chapters = replanInput.chapters.map(
      (chapter) => {
        const saved = storedByChapter.get(
          chapter.chapterId,
        );

        const update = explicitUpdates.get(
          chapter.chapterId,
        );

        return {
          ...chapter,

          mastery:
            update?.updatedMastery ??
            saved?.mastery ??
            chapter.mastery,
        };
      },
    );

    const result = replanStudy({
      ...replanInput,
      chapters,
      progress,
    });

    return {
      ...result,

      progressSource:
        "eve-session-state-and-explicit-input",

      storedProgressSummary: {
        totalCompletedEvents:
          stored.totalCompletedEvents,

        totalAssessments:
          stored.totalAssessments,

        totalCompletedMinutes:
          stored.totalCompletedMinutes,
      },

      progressIntegrationNotes: [
        "Stored and explicitly supplied cumulative " +
          "progress are merged using the larger value.",

        "Completed preparation is not added twice.",

        "Explicit mastery updates take precedence " +
          "over stored mastery.",

        "Additional remediation must be supplied " +
          "explicitly to avoid repeatedly scheduling it.",
      ],
    };
  },
});
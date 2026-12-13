import { defineTool } from "eve/tools";
import { z } from "zod";

import {
  summarizeProgress,
} from "../lib/progress/progress-engine.ts";

import {
  progressState,
} from "../lib/progress/progress-state.ts";

export default defineTool({
  description:
    "Retrieve recorded student preparation, completed " +
    "learning time, revision time and latest mastery " +
    "assessment for the current session.",

  inputSchema: z.object({
    chapterId: z.string().trim().min(1).optional(),
  }),

  availableInSubagents: false,

  async execute({ chapterId }) {
    const summary = summarizeProgress(
      progressState.get(),
    );

    return {
      ...summary,

      chapters: chapterId
        ? summary.chapters.filter(
            (chapter) =>
              chapter.chapterId === chapterId,
          )
        : summary.chapters,

      storage: "eve-session-state",

      limitations: [
        "Only recorded preparation is included.",
        "Completed study time does not establish mastery.",
        "Progress belongs to the current session.",
      ],
    };
  },
});
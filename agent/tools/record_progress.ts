import { defineTool } from "eve/tools";

import {
  progressEventSchema,
} from "../lib/progress/progress-schema.ts";

import {
  recordProgressEvent,
  summarizeProgress,
} from "../lib/progress/progress-engine.ts";

import {
  progressState,
} from "../lib/progress/progress-state.ts";

export default defineTool({
  description:
    "Record preparation that the student has actually completed. " +
    "Never record future scheduled work as completed. " +
    "Reuse the same event ID when retrying the same event.",

  inputSchema: progressEventSchema,

  availableInSubagents: false,

  async execute(input) {
    let duplicate = false;

    progressState.update((current) => {
      const result = recordProgressEvent(
        current,
        input,
      );

      if (result.ledger.events.length > 2000) {
        throw new Error(
          "Progress event storage limit reached.",
        );
      }

      if (
        Buffer.byteLength(
          JSON.stringify(result.ledger),
          "utf8",
        ) > 1024 * 1024
      ) {
        throw new Error(
          "Progress storage size limit reached.",
        );
      }

      duplicate = result.duplicate;

      return result.ledger;
    });

    return {
      recorded: !duplicate,
      duplicate,

      eventId: input.eventId,

      storage: "eve-session-state",

      summary: summarizeProgress(
        progressState.get(),
      ),
    };
  },
});
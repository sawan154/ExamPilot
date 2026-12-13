import { defineAgent } from "eve";

import {
  examPilotModel,
  MODEL_CONTEXT_WINDOW,
} from "../../lib/model.ts";

export default defineAgent({
  description:
    "Specialist academic material auditor. " +
    "Analyze extracted syllabus content, student notes, " +
    "handwritten note observations, historical examination " +
    "questions and conflicting academic claims. " +
    "Identify topics, missing materials, unreadable content, " +
    "unsupported claims and evidence proposals. " +
    "Return source-grounded findings to the parent agent " +
    "without modifying persistent evidence or study plans.",

  model: examPilotModel,

  modelContextWindowTokens:
    MODEL_CONTEXT_WINDOW,

  tool: false,
});
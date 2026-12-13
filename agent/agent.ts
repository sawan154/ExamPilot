import { defineAgent } from "eve";

import {
  examPilotModel,
  MODEL_CONTEXT_WINDOW,
} from "./lib/model.ts";

export default defineAgent({
  model: examPilotModel,

  modelContextWindowTokens:
    MODEL_CONTEXT_WINDOW,
});

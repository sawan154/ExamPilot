import { defineAgent } from "eve";

import {
  examPilotModel,
  MODEL_CONTEXT_WINDOW,
} from "./lib/model.ts";

export default defineAgent({
  build: {
    externalDependencies: ["sharp"],
  },

  model: examPilotModel,

  modelContextWindowTokens:
    MODEL_CONTEXT_WINDOW,
});

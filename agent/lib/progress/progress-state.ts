import { defineState } from "eve/context";

import {
  createEmptyProgress,
} from "./progress-engine.ts";

import type {
  ProgressLedger,
} from "./progress-schema.ts";

export const progressState =
  defineState<ProgressLedger>(
    "exam-pilot.progress.v1",
    () => createEmptyProgress(),
  );
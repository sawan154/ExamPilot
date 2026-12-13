
import { defineState } from "eve/context";

import {
  createEmptyLedger,
} from "./evidence-ledger.ts";

import type {
  EvidenceLedger,
} from "./evidence-schema.ts";

export const evidenceState =
  defineState<EvidenceLedger>(
    "exam-pilot.evidence.v1",
    () => createEmptyLedger()
  );

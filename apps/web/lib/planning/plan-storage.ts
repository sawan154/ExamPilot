import { studyStorage } from "../exam-pilot/study-sync";
import { z } from "zod";

import type {
  Chapter,
  RankingResult,
  StudyPlan,
} from "./planning-types";

import {
  replanContextSchema,
} from "./replan-persistence";

import type {
  ReplanContext,
} from "./replan-persistence";

import type {
  ProfileResult,
} from "@/lib/exam-pilot/profile-result";

import type {
  PlanPreferences,
  SavedPlanningState,
  SavedPlanVersion,
} from "./plan-types";

const STORAGE_PREFIX =
  "exam-pilot.planning.plans.v1:";

const MAX_VERSIONS = 20;

const MAX_STORAGE_BYTES = 2 * 1024 * 1024;

const preferencesSchema = z.object({
  sessionMinutes: z.number().int().min(15).max(90),
  breakMinutes: z.number().int().min(5).max(30),
  revisionPercent: z.number().min(0).max(40),
  defaultChapterMinutes: z.number().int().positive(),
});

const minutesSchema = z.number().int().nonnegative();

const rankingSchema = z.object({
  rankedChapters: z.array(
    z.object({
      chapterId: z.string(),
      title: z.string(),
      rank: z.number().int().positive(),
      priorityScore: z.number().min(0).max(100),
      priorityBand: z.string(),
      reasons: z.array(z.string()),
      warnings: z.array(z.string()),
      recommendedActions: z.array(z.string()),
    }).passthrough()
  ),

  knownEstimatedMinutes: minutesSchema,
  unknownDurationCount: minutesSchema,
  knownTimeShortfallMinutes: minutesSchema,

  methodology: z.object({
    disclaimer: z.string(),
  }).passthrough(),
}).passthrough();

const sessionSchema = z.object({
  sessionId: z.string(),
  chapterId: z.string().nullable(),
  title: z.string(),

  kind: z.enum([
    "study",
    "practice",
    "diagnostic",
    "material_recovery",
    "syllabus_verification",
    "revision",
    "break",
    "personal_buffer",
  ]),

  start: z.iso.datetime({ offset: true }),
  end: z.iso.datetime({ offset: true }),
  durationMinutes: z.number().int().positive(),
  provisional: z.boolean(),
}).passthrough();

const studyPlanSchema = z.object({
  sessions: z.array(sessionSchema),

  blockedTopics: z.array(
    z.object({
      chapterId: z.string(),
      title: z.string(),
      reason: z.string(),
    }).passthrough()
  ),

  unscheduledTasks: z.array(
    z.object({
      title: z.string(),
      remainingMinutes: minutesSchema,
      reason: z.string(),
    }).passthrough()
  ),

  summary: z.object({
    totalWindowMinutes: minutesSchema,
    availableStudyMinutes: minutesSchema,
    scheduledStudyMinutes: minutesSchema,
    unusedStudyMinutes: minutesSchema,
    unallocatedWindowMinutes: minutesSchema,
    reservedBufferMinutes: minutesSchema,
    scheduledBufferMinutes: minutesSchema,
    unusedBufferMinutes: minutesSchema,
    scheduledRevisionMinutes: minutesSchema,
    totalSessions: minutesSchema,
  }).passthrough(),

  warnings: z.array(z.string()),
  assumptions: z.array(z.string()),
}).passthrough();

const savedRankingSchema = z.object({
  inputSnapshot: z.string(),
  ranking: rankingSchema,
  calculatedAt: z.iso.datetime(),
});

const planVersionSchema = z.object({
  planId: z.string().min(1),
  version: z.number().int().positive(),
  profileKey: z.string(),
  inputSnapshot: z.string(),
  ranking: rankingSchema,
  preferences: preferencesSchema,
  plan: studyPlanSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  reason: z.string().min(1),
  replanContext: replanContextSchema.optional(),
});

const planningStateSchema = z.object({
  schemaVersion: z.literal(1),
  profileKey: z.string(),
  ranking: savedRankingSchema.nullable(),
  activePlanId: z.string().nullable(),
  versions: z.array(planVersionSchema).max(MAX_VERSIONS),
  updatedAt: z.iso.datetime(),
});

function storageKey(profileKey: string) {
  return STORAGE_PREFIX + encodeURIComponent(profileKey);
}

function now() {
  return new Date().toISOString();
}

function emptyState(
  profileKey: string
): SavedPlanningState {
  return {
    schemaVersion: 1,
    profileKey,
    ranking: null,
    activePlanId: null,
    versions: [],
    updatedAt: now(),
  };
}

export function createPlanningSnapshot(
  profile: ProfileResult,
  chapters: Chapter[]
): string {
  return JSON.stringify({
    profile: profile.profile,
    time: profile.time,

    chapters: [...chapters].sort((a, b) =>
      a.chapterId.localeCompare(b.chapterId)
    ),
  });
}

function validatePlan(plan: StudyPlan) {
  const summary = plan.summary;

  if (summary.totalSessions !== plan.sessions.length) {
    throw new Error("Saved plan session count mismatch.");
  }

  if (
    summary.scheduledStudyMinutes >
    summary.availableStudyMinutes
  ) {
    throw new Error("Saved plan exceeds its study budget.");
  }

  if (
    summary.scheduledBufferMinutes >
    summary.reservedBufferMinutes
  ) {
    throw new Error("Saved plan exceeds its buffer budget.");
  }

  if (
    summary.scheduledStudyMinutes +
    summary.scheduledBufferMinutes +
    summary.unallocatedWindowMinutes !==
    summary.totalWindowMinutes
  ) {
    throw new Error("Saved plan allocation mismatch.");
  }

  const ordered = [...plan.sessions].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start)
  );

  const ids = new Set<string>();

  let previousEnd = -Infinity;
  let studyMinutes = 0;
  let bufferMinutes = 0;
  let revisionMinutes = 0;

  for (const session of ordered) {
    if (ids.has(session.sessionId)) {
      throw new Error("Duplicate saved session identifier.");
    }

    ids.add(session.sessionId);

    const start = Date.parse(session.start);
    const end = Date.parse(session.end);

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      end <= start
    ) {
      throw new Error("Invalid saved session timestamps.");
    }

    if (
      (end - start) / 60000 !== session.durationMinutes
    ) {
      throw new Error("Saved session duration mismatch.");
    }

    if (start < previousEnd) {
      throw new Error("Saved sessions overlap.");
    }

    previousEnd = end;

    if (
      session.kind === "break" ||
      session.kind === "personal_buffer"
    ) {
      bufferMinutes += session.durationMinutes;
    } else {
      studyMinutes += session.durationMinutes;
    }

    if (session.kind === "revision") {
      revisionMinutes += session.durationMinutes;
    }
  }

  if (
    studyMinutes !== summary.scheduledStudyMinutes ||
    bufferMinutes !== summary.scheduledBufferMinutes ||
    revisionMinutes !== summary.scheduledRevisionMinutes
  ) {
    throw new Error("Saved session totals do not match.");
  }
}

function validateState(
  value: unknown,
  profileKey: string
): SavedPlanningState {
  const parsed = planningStateSchema.parse(value);

  // Runtime schemas validate the persistence envelope
  // and the principal timetable fields.
  const state =
    parsed as unknown as SavedPlanningState;

  if (state.profileKey !== profileKey) {
    throw new Error("Saved planning profile mismatch.");
  }

  const ids = new Set<string>();
  const versions = new Set<number>();

  for (const version of state.versions) {
    if (version.profileKey !== profileKey) {
      throw new Error("Saved plan belongs to another profile.");
    }

    if (
      ids.has(version.planId) ||
      versions.has(version.version)
    ) {
      throw new Error("Duplicate saved plan version.");
    }

    ids.add(version.planId);
    versions.add(version.version);

    validatePlan(version.plan);
    if (version.replanContext) {
  const context = version.replanContext;
  const summary = version.plan.summary;

  if (
    context.remainingAvailableStudyMinutes !==
    summary.availableStudyMinutes
  ) {
    throw new Error(
      "Revised plan study budget mismatch."
    );
  }

  if (
    context.reservedBufferMinutes !==
    summary.reservedBufferMinutes
  ) {
    throw new Error(
      "Revised plan buffer budget mismatch."
    );
  }

  const totalWindowMinutes =
    context.freeWindows.reduce(
      (total, window) =>
        total +
        (
          Date.parse(window.end) -
          Date.parse(window.start)
        ) / 60000,
      0
    );

  if (
    totalWindowMinutes !==
    summary.totalWindowMinutes
  ) {
    throw new Error(
      "Revised plan free-window duration mismatch."
    );
  }

  for (const session of version.plan.sessions) {
    const start = Date.parse(session.start);
    const end = Date.parse(session.end);

    const contained = context.freeWindows.some(
      window =>
        start >= Date.parse(window.start) &&
        end <= Date.parse(window.end)
    );

    if (!contained) {
      throw new Error(
        "Revised session falls outside remaining free windows."
      );
    }
  }
}
  }

  if (
    state.activePlanId !== null &&
    !ids.has(state.activePlanId)
  ) {
    throw new Error("Active study plan could not be found.");
  }

  return state;
}

export function loadPlanningState(
  profileKey: string
): SavedPlanningState {
  const raw = studyStorage.getItem(
    storageKey(profileKey)
  );

  if (!raw) {
    return emptyState(profileKey);
  }

  return validateState(
    JSON.parse(raw),
    profileKey
  );
}

function writePlanningState(
  state: SavedPlanningState
): SavedPlanningState {
  const validated = validateState(
    state,
    state.profileKey
  );

  const serialized = JSON.stringify(validated);

  const bytes = new TextEncoder()
    .encode(serialized).byteLength;

  if (bytes > MAX_STORAGE_BYTES) {
    throw new Error(
      "Study plan storage limit exceeded."
    );
  }

  studyStorage.setItem(
    storageKey(state.profileKey),
    serialized
  );

  return validated;
}

export function saveRankingResult(
  profileKey: string,
  inputSnapshot: string,
  ranking: RankingResult
): SavedPlanningState {
  const state = loadPlanningState(profileKey);

  return writePlanningState({
    ...state,

    ranking: {
      inputSnapshot,
      ranking,
      calculatedAt: now(),
    },

    updatedAt: now(),
  });
}

export function restoreRankingResult(
  profileKey: string,
  inputSnapshot: string
): RankingResult | null {
  const state = loadPlanningState(profileKey);

  if (
    !state.ranking ||
    state.ranking.inputSnapshot !== inputSnapshot
  ) {
    return null;
  }

  return state.ranking.ranking;
}

export function invalidateSavedPlanning(
  profileKey: string
): SavedPlanningState {
  const state = loadPlanningState(profileKey);

  return writePlanningState({
    ...state,
    ranking: null,
    activePlanId: null,
    updatedAt: now(),
  });
}

export function savePlanVersion(input: {
  profileKey: string;
  inputSnapshot: string;
  ranking: RankingResult;
  preferences: PlanPreferences;
  plan: StudyPlan;
  reason?: string;
  replanContext?: ReplanContext;
}): SavedPlanVersion {
  const state = loadPlanningState(
    input.profileKey
  );
  if (input.replanContext) {
  if (
    state.activePlanId !==
    input.replanContext.parentPlanId
  ) {
    throw new Error(
      "The active timetable has changed. " +
      "Generate a new replanning preview."
    );
  }

  const parent = state.versions.find(
    item =>
      item.planId ===
      input.replanContext?.parentPlanId
  );

  if (
    !parent ||
    parent.inputSnapshot !== input.inputSnapshot
  ) {
    throw new Error(
      "The revised plan does not match " +
      "the original planning inputs."
    );
  }

  if (
    input.replanContext.remainingAvailableStudyMinutes >
    parent.plan.summary.availableStudyMinutes
  ) {
    throw new Error(
      "Replanning cannot restore previously lost time."
    );
  }
}

  const timestamp = now();

  const nextVersion =
    Math.max(
      0,
      ...state.versions.map(item => item.version)
    ) + 1;

  const version: SavedPlanVersion = {
    planId: crypto.randomUUID(),
    version: nextVersion,
    profileKey: input.profileKey,
    inputSnapshot: input.inputSnapshot,
    ranking: input.ranking,
    replanContext: input.replanContext
  ? replanContextSchema.parse(input.replanContext)
  : undefined,

    preferences: preferencesSchema.parse(
      input.preferences
    ),

    plan: input.plan,
    createdAt: timestamp,
    updatedAt: timestamp,

    reason:
      input.reason ??
      "Study timetable generated",
  };

  const versions = [
    ...state.versions,
    version,
  ].slice(-MAX_VERSIONS);

  writePlanningState({
    ...state,

    ranking: {
      inputSnapshot: input.inputSnapshot,
      ranking: input.ranking,
      calculatedAt:
        state.ranking?.inputSnapshot ===
        input.inputSnapshot
          ? state.ranking.calculatedAt
          : timestamp,
    },

    activePlanId: version.planId,
    versions,
    updatedAt: timestamp,
  });

  return version;
}

export function restoreActivePlan(
  profileKey: string,
  inputSnapshot: string
): SavedPlanVersion | null {
  const state = loadPlanningState(profileKey);

  const active = state.versions.find(
    item => item.planId === state.activePlanId
  );

  if (
    !active ||
    active.inputSnapshot !== inputSnapshot
  ) {
    return null;
  }

  return active;
}

export function deactivateActivePlan(
  profileKey: string
): void {
  const state = loadPlanningState(profileKey);

  writePlanningState({
    ...state,
    activePlanId: null,
    updatedAt: now(),
  });
}

export function getPlanHistory(
  profileKey: string
): SavedPlanVersion[] {
  return [...loadPlanningState(profileKey).versions]
    .sort((a, b) => b.version - a.version);
}
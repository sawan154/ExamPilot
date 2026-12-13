import { z } from "zod";

import type {
  EvidenceLedger,
  EvidenceRecord,
  EvidenceInput,
} from "./evidence-schema.ts";

export const conflictResolutionInputSchema = z.object({
  subject: z.string().trim().min(1).optional(),

  context: z.string().trim().min(1).optional(),
});

export type ConflictResolutionInput =
  z.input<typeof conflictResolutionInputSchema>;

type SourceType =
  EvidenceInput["source"]["sourceType"];

type Category =
  EvidenceInput["category"];

function normalize(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function valueKey(
  value: EvidenceInput["value"],
): string {
  return JSON.stringify(
    typeof value === "string"
      ? normalize(value)
      : value
  );
}

const defaultAuthority: Record<SourceType, number> = {
  official_syllabus: 80,
  past_paper: 80,
  teacher_material: 70,
  student_notes: 50,
  handwritten_image: 50,
  student_self_report: 40,
  class_message: 10,
  quiz_result: 80,
  system_observation: 70,
  external_reference: 50,
};

const categoryAuthority: Partial<
  Record<Category, Partial<Record<SourceType, number>>>
> = {
  syllabus_membership: {
    official_syllabus: 100,
    teacher_material: 70,
    past_paper: 30,
    student_self_report: 30,
    class_message: 10,
  },

  exam_appearance: {
    past_paper: 100,
    teacher_material: 60,
    student_self_report: 40,
    class_message: 10,
  },

  exam_marks: {
    past_paper: 100,
    teacher_material: 60,
    student_self_report: 40,
    class_message: 10,
  },

  student_mastery: {
    quiz_result: 100,
    system_observation: 80,
    student_self_report: 40,
    class_message: 10,
  },

  material_availability: {
    system_observation: 100,
    student_self_report: 80,
    student_notes: 70,
    handwritten_image: 70,
    class_message: 10,
  },

  material_quality: {
    system_observation: 100,
    handwritten_image: 80,
    student_self_report: 50,
    class_message: 10,
  },

  time_commitment: {
    student_self_report: 100,
    teacher_material: 80,
    class_message: 30,
  },

  exam_requirement: {
    official_syllabus: 100,
    teacher_material: 80,
    student_self_report: 40,
    class_message: 10,
  },
};

export function getSourceAuthority(
  record: EvidenceRecord,
): number {
  const evidence = record.evidence;

  return (
    categoryAuthority[evidence.category]?.[
      evidence.source.sourceType
    ] ??
    defaultAuthority[evidence.source.sourceType]
  );
}

function verificationWeight(
  status: EvidenceInput["verificationStatus"],
): number {
  switch (status) {
    case "verified":
      return 3;

    case "provisional":
      return 2;

    case "unverified":
      return 1;

    default:
      return 0;
  }
}

function compareRecords(
  first: EvidenceRecord,
  second: EvidenceRecord,
): number {
  const verificationDifference =
    verificationWeight(
      second.evidence.verificationStatus
    ) -
    verificationWeight(
      first.evidence.verificationStatus
    );

  if (verificationDifference !== 0) {
    return verificationDifference;
  }

  return (
    getSourceAuthority(second) -
    getSourceAuthority(first)
  );
}

function describeRecord(
  record: EvidenceRecord,
) {
  return {
    evidenceId: record.evidenceId,

    value: record.evidence.value,

    sourceName:
      record.evidence.source.sourceName,

    sourceType:
      record.evidence.source.sourceType,

    sourceReference:
      record.evidence.source.sourceReference,

    documentId:
      record.evidence.source.documentId ?? null,

    pageNumber:
      record.evidence.source.pageNumber ?? null,

    verificationStatus:
      record.evidence.verificationStatus,

    confidence:
      record.evidence.confidence,

    authorityScore:
      getSourceAuthority(record),
  };
}

export function resolveEvidenceConflicts(
  ledger: EvidenceLedger,

  rawInput: ConflictResolutionInput = {},
) {
  const input =
    conflictResolutionInputSchema.parse(rawInput);

  const groups = new Map<
    string,
    EvidenceRecord[]
  >();

  for (const record of ledger.records) {
    const evidence = record.evidence;

    if (
      evidence.verificationStatus === "rejected"
    ) {
      continue;
    }

    if (
      input.subject &&
      normalize(evidence.subject) !==
      normalize(input.subject)
    ) {
      continue;
    }

    if (
      input.context &&
      normalize(evidence.context) !==
      normalize(input.context)
    ) {
      continue;
    }

    const existing =
      groups.get(record.claimKey) ?? [];

    groups.set(
      record.claimKey,
      [...existing, record],
    );
  }

  const conflicts = [];

  for (const [claimKey, records] of groups) {
    const distinctValues = new Set(
      records.map(record =>
        valueKey(record.evidence.value)
      )
    );

    if (distinctValues.size < 2) {
      continue;
    }

    const eligible = records
      .filter(record =>
        record.evidence.verificationStatus ===
          "verified" ||
        record.evidence.verificationStatus ===
          "provisional"
      )
      .sort(compareRecords);

    const first = records[0].evidence;

    let resolutionStatus:
      | "resolved"
      | "provisional"
      | "unresolved" = "unresolved";

    let preferredValue:
      EvidenceInput["value"] | null = null;

    let supportingEvidenceIds: string[] = [];

    let reason =
      "No sufficiently reliable evidence resolves the conflict.";

    if (eligible.length > 0) {
      const best = eligible[0];

      const topRecords = eligible.filter(
        record =>
          compareRecords(record, best) === 0
      );

      const topValues = new Set(
        topRecords.map(record =>
          valueKey(record.evidence.value)
        )
      );

      if (topValues.size > 1) {
        reason =
          "Equally ranked evidence supports " +
          "contradictory claims.";
      } else {
        const verifiedOpposition =
          eligible.some(record =>
            record.evidence.verificationStatus ===
              "verified" &&
            valueKey(record.evidence.value) !==
              valueKey(best.evidence.value)
          );

        const disputedOpposition =
          records.some(record =>
            record.evidence.verificationStatus ===
              "disputed" &&
            valueKey(record.evidence.value) !==
              valueKey(best.evidence.value)
          );

        if (verifiedOpposition) {
          reason =
            "Verified sources disagree. " +
            "Human clarification is required.";
        } else if (disputedOpposition) {
          reason =
            "Disputed opposing evidence requires review.";
        } else {
          preferredValue = best.evidence.value;

          supportingEvidenceIds = eligible
            .filter(record =>
              valueKey(record.evidence.value) ===
              valueKey(best.evidence.value)
            )
            .map(record => record.evidenceId);

          const authoritative =
            getSourceAuthority(best) >= 90;

          if (
            best.evidence.verificationStatus ===
              "verified" &&
            authoritative
          ) {
            resolutionStatus = "resolved";

            reason =
              "Verified, category-appropriate " +
              "authoritative evidence outweighs " +
              "lower-quality competing claims.";
          } else {
            resolutionStatus = "provisional";

            reason =
              "One claim has stronger supporting " +
              "evidence, but confirmation is incomplete.";
          }
        }
      }
    }

    let recommendedAction: string;

    if (resolutionStatus === "resolved") {
      recommendedAction =
        "Use the preferred value for planning. " +
        "Preserve competing evidence and explain the decision.";
    } else if (
      resolutionStatus === "provisional"
    ) {
      recommendedAction =
        "Treat the preferred value as tentative. " +
        "Seek authoritative confirmation before exclusion.";
    } else {
      recommendedAction =
        "Do not make a consequential decision " +
        "until the conflict is clarified.";
    }

    conflicts.push({
      claimKey,

      category: first.category,

      subject: first.subject,

      predicate: first.predicate,

      context: first.context,

      resolutionStatus,

      preferredValue,

      supportingEvidenceIds,

      competingEvidence:
        records.map(describeRecord),

      reason,

      recommendedAction,
    });
  }

  return {
    totalConflicts: conflicts.length,

    resolvedCount: conflicts.filter(
      item =>
        item.resolutionStatus === "resolved"
    ).length,

    provisionalCount: conflicts.filter(
      item =>
        item.resolutionStatus === "provisional"
    ).length,

    unresolvedCount: conflicts.filter(
      item =>
        item.resolutionStatus === "unresolved"
    ).length,

    conflicts,

    limitations: [
      "Source authority scores are engineering heuristics.",
      "Verification status depends on upstream evidence quality.",
      "Confidence scores do not determine the winning claim.",
      "Different contexts are evaluated separately.",
      "Temporal changes require additional contextual review.",
      "Resolution does not modify or delete original evidence.",
    ],
  };
}

import { createHash } from "node:crypto";

import {
  evidenceInputSchema,
  evidenceLedgerSchema,
  type EvidenceInput,
  type EvidenceRecord,
  type EvidenceLedger,
} from "./evidence-schema.ts";

function hash(value: string): string {
  return createHash("sha256")
    .update(value)
    .digest("hex");
}

function normalize(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function normalizeValue(
  value: EvidenceInput["value"]
) {
  return typeof value === "string"
    ? normalize(value)
    : value;
}

export function createClaimKey(
  input: EvidenceInput
): string {
  return hash(
    JSON.stringify([
      input.category,
      normalize(input.subject),
      normalize(input.predicate),
      normalize(input.context),
    ])
  );
}

export function createEvidenceFingerprint(
  input: EvidenceInput
): string {
  return hash(
    JSON.stringify([
      createClaimKey(input),
      normalizeValue(input.value),
      input.source.sourceType,
      input.source.documentId ??
        normalize(input.source.sourceName),
      input.source.pageNumber ?? null,
      input.source.imageRegion ?? null,
      input.source.documentId
        ? null
        : normalize(input.source.sourceReference),
    ])
  );
}

export function createEmptyLedger(): EvidenceLedger {
  return {
    version: 1,
    records: [],
  };
}

export function addEvidence(
  ledger: EvidenceLedger,
  rawInput: EvidenceInput
) {
  const validLedger =
    evidenceLedgerSchema.parse(ledger);

  const input =
    evidenceInputSchema.parse(rawInput);

  const fingerprint =
    createEvidenceFingerprint(input);

  const existing = validLedger.records.find(
    (record) =>
      record.fingerprint === fingerprint
  );

  if (existing) {
    return {
      ledger: validLedger,
      record: existing,
      duplicate: true,
    };
  }

  const record: EvidenceRecord = {
    evidenceId: `ev_${fingerprint}`,
    claimKey: createClaimKey(input),
    fingerprint,
    evidence: input,
    createdAt: new Date().toISOString(),
  };

  return {
    ledger: {
      version: 1 as const,
      records: [
        ...validLedger.records,
        record,
      ],
    },
    record,
    duplicate: false,
  };
}

export function addEvidenceBatch(
  ledger: EvidenceLedger,
  inputs: EvidenceInput[]
) {
  let currentLedger =
    evidenceLedgerSchema.parse(ledger);

  let addedCount = 0;
  let duplicateCount = 0;

  const records: EvidenceRecord[] = [];

  for (const input of inputs) {
    const result =
      addEvidence(currentLedger, input);

    currentLedger = result.ledger;

    records.push(result.record);

    if (result.duplicate) {
      duplicateCount++;
    } else {
      addedCount++;
    }
  }

  return {
    ledger: currentLedger,
    addedCount,
    duplicateCount,
    records,
  };
}

export function queryEvidence(
  ledger: EvidenceLedger,
  filters: {
    subject?: string;
    category?: EvidenceInput["category"];
    verificationStatus?:
      EvidenceInput["verificationStatus"];
    sourceType?:
      EvidenceInput["source"]["sourceType"];
  } = {}
) {
  const validLedger =
    evidenceLedgerSchema.parse(ledger);

  return validLedger.records.filter(
    ({ evidence }) => {
      if (
        filters.subject &&
        normalize(evidence.subject) !==
          normalize(filters.subject)
      ) {
        return false;
      }

      if (
        filters.category &&
        evidence.category !== filters.category
      ) {
        return false;
      }

      if (
        filters.verificationStatus &&
        evidence.verificationStatus !==
          filters.verificationStatus
      ) {
        return false;
      }

      if (
        filters.sourceType &&
        evidence.source.sourceType !==
          filters.sourceType
      ) {
        return false;
      }

      return true;
    }
  );
}

export function detectEvidenceConflicts(
  ledger: EvidenceLedger
) {
  const validLedger =
    evidenceLedgerSchema.parse(ledger);

  const groups =
    new Map<string, EvidenceRecord[]>();

  for (const record of validLedger.records) {
    if (
      record.evidence.verificationStatus ===
      "rejected"
    ) {
      continue;
    }

    const group =
      groups.get(record.claimKey) ?? [];

    group.push(record);

    groups.set(record.claimKey, group);
  }

  const conflicts = [];

  for (const [claimKey, records] of groups) {
    const distinctValues = new Set(
      records.map((record) =>
        JSON.stringify(
          normalizeValue(
            record.evidence.value
          )
        )
      )
    );

    if (distinctValues.size <= 1) {
      continue;
    }

    conflicts.push({
      claimKey,

      subject:
        records[0].evidence.subject,

      predicate:
        records[0].evidence.predicate,

      context:
        records[0].evidence.context,

      status: "potential_conflict" as const,

      evidenceIds:
        records.map(
          (record) => record.evidenceId
        ),

      competingClaims:
        records.map((record) => ({
          evidenceId: record.evidenceId,

          value: record.evidence.value,

          source:
            record.evidence.source.sourceName,

          sourceType:
            record.evidence.source.sourceType,

          confidence:
            record.evidence.confidence,

          verificationStatus:
            record.evidence.verificationStatus,
        })),

      recommendedAction:
        "Review competing sources and verify the claim before making a consequential academic decision.",
    });
  }

  return conflicts;
}

export function summarizeEvidence(
  ledger: EvidenceLedger
) {
  const validLedger =
    evidenceLedgerSchema.parse(ledger);

  const byStatus = {
    unverified: 0,
    provisional: 0,
    verified: 0,
    disputed: 0,
    rejected: 0,
  };

  const bySource: Record<string, number> = {};

  for (const { evidence } of validLedger.records) {
    byStatus[evidence.verificationStatus]++;

    const sourceType =
      evidence.source.sourceType;

    bySource[sourceType] =
      (bySource[sourceType] ?? 0) + 1;
  }

  const conflicts =
    detectEvidenceConflicts(validLedger);

  return {
    totalRecords: validLedger.records.length,

    distinctClaims: new Set(
      validLedger.records.map(
        (record) => record.claimKey
      )
    ).size,

    byStatus,

    bySource,

    conflictCount: conflicts.length,

    conflicts,
  };
}

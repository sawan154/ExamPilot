
import {
  mkdir,
  readFile,
  writeFile,
  rename,
  rm,
} from "node:fs/promises";

import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";

import {
  evidenceLedgerSchema,
  type EvidenceInput,
  type EvidenceLedger,
} from "./evidence-schema.ts";

import {
  createEmptyLedger,
  addEvidenceBatch,
  queryEvidence,
  summarizeEvidence,
} from "./evidence-ledger.ts";

const MAX_LEDGER_BYTES = 10 * 1024 * 1024;

const pendingOperations =
  new Map<string, Promise<void>>();

function validateSessionId(
  sessionId: string
): string {
  if (
    !/^[a-zA-Z0-9_-]{1,128}$/.test(sessionId)
  ) {
    throw new Error("Invalid session identifier.");
  }

  return sessionId;
}

async function withLock<T>(
  key: string,
  operation: () => Promise<T>
): Promise<T> {
  const previous =
    pendingOperations.get(key) ??
    Promise.resolve();

  const result = previous
    .catch(() => undefined)
    .then(operation);

  const settled = result.then(
    () => undefined,
    () => undefined
  );

  pendingOperations.set(key, settled);

  try {
    return await result;
  } finally {
    if (pendingOperations.get(key) === settled) {
      pendingOperations.delete(key);
    }
  }
}

export class EvidenceStore {
  private readonly rootDirectory: string;

  constructor(rootDirectory: string) {
    this.rootDirectory =
      resolve(rootDirectory);
  }

  private getLedgerPath(
    sessionId: string
  ): string {
    const safeId =
      validateSessionId(sessionId);

    return join(
      this.rootDirectory,
      `${safeId}.json`
    );
  }

  async load(
    sessionId: string
  ): Promise<EvidenceLedger> {
    const filePath =
      this.getLedgerPath(sessionId);

    let content: string;

    try {
      content = await readFile(
        filePath,
        "utf8"
      );
    } catch (error) {
      const fsError =
        error as NodeJS.ErrnoException;

      if (fsError.code === "ENOENT") {
        return createEmptyLedger();
      }

      throw error;
    }

    if (
      Buffer.byteLength(content, "utf8") >
      MAX_LEDGER_BYTES
    ) {
      throw new Error(
        "Evidence ledger exceeds storage limit."
      );
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error(
        "Stored evidence ledger contains invalid JSON."
      );
    }

    return evidenceLedgerSchema.parse(parsed);
  }

  private async writeLedger(
    sessionId: string,
    ledger: EvidenceLedger
  ): Promise<void> {
    const validated =
      evidenceLedgerSchema.parse(ledger);

    const filePath =
      this.getLedgerPath(sessionId);

    const serialized = JSON.stringify(
      validated,
      null,
      2
    );

    if (
      Buffer.byteLength(serialized, "utf8") >
      MAX_LEDGER_BYTES
    ) {
      throw new Error(
        "Evidence ledger exceeds storage limit."
      );
    }

    await mkdir(this.rootDirectory, {
      recursive: true,
    });

    const temporaryPath =
      `${filePath}.${randomUUID()}.tmp`;

    try {
      await writeFile(
        temporaryPath,
        serialized,
        {
          encoding: "utf8",
          flag: "wx",
        }
      );

      await rename(
        temporaryPath,
        filePath
      );
    } finally {
      await rm(temporaryPath, {
        force: true,
      });
    }
  }

  async append(
    sessionId: string,
    inputs: EvidenceInput[]
  ) {
    const filePath =
      this.getLedgerPath(sessionId);

    return withLock(
      filePath,
      async () => {
        const ledger =
          await this.load(sessionId);

        const result =
          addEvidenceBatch(
            ledger,
            inputs
          );

        if (result.addedCount > 0) {
          await this.writeLedger(
            sessionId,
            result.ledger
          );
        }

        return {
          addedCount: result.addedCount,

          duplicateCount:
            result.duplicateCount,

          records: result.records,

          totalRecords:
            result.ledger.records.length,
        };
      }
    );
  }

  async query(
    sessionId: string,
    filters: Parameters<
      typeof queryEvidence
    >[1] = {}
  ) {
    const ledger =
      await this.load(sessionId);

    return queryEvidence(
      ledger,
      filters
    );
  }

  async summarize(
    sessionId: string
  ) {
    const ledger =
      await this.load(sessionId);

    return summarizeEvidence(ledger);
  }
}


import test from "node:test";
import assert from "node:assert/strict";

import {
  mkdtemp,
  rm,
  writeFile,
  readFile,
  readdir,
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  EvidenceStore,
} from "../agent/lib/evidence/evidence-store.ts";

import type {
  EvidenceInput,
} from "../agent/lib/evidence/evidence-schema.ts";

function makeEvidence(
  overrides: Partial<EvidenceInput> = {}
): EvidenceInput {
  return {
    category: "syllabus_membership",
    subject: "Chapter 13",
    predicate: "included_in_syllabus",
    value: false,
    context: "Control Systems",

    source: {
      sourceType: "class_message",
      sourceName: "Class group",
      sourceReference: "Message 1",
    },

    extractionMethod: "student_report",
    confidence: 0.3,
    verificationStatus: "unverified",
    notes: [],

    ...overrides,
  };
}

async function withStore(
  operation: (
    store: EvidenceStore,
    directory: string
  ) => Promise<void>
) {
  const directory = await mkdtemp(
    join(tmpdir(), "exam-pilot-evidence-")
  );

  try {
    const store =
      new EvidenceStore(directory);

    await operation(store, directory);
  } finally {
    await rm(directory, {
      recursive: true,
      force: true,
    });
  }
}

test("Returns empty ledger for new session", async () => {
  await withStore(async (store) => {
    const ledger =
      await store.load("session-1");

    assert.equal(ledger.records.length, 0);
  });
});

test("Persists evidence to disk", async () => {
  await withStore(async (store, directory) => {
    await store.append(
      "session-1",
      [makeEvidence()]
    );

    const content = await readFile(
      join(directory, "session-1.json"),
      "utf8"
    );

    const parsed = JSON.parse(content);

    assert.equal(parsed.records.length, 1);
  });
});

test("Reloads evidence after store recreation", async () => {
  await withStore(async (store, directory) => {
    await store.append(
      "session-1",
      [makeEvidence()]
    );

    const restarted =
      new EvidenceStore(directory);

    const ledger =
      await restarted.load("session-1");

    assert.equal(ledger.records.length, 1);
  });
});

test("Prevents persistent duplicate records", async () => {
  await withStore(async (store) => {
    await store.append(
      "session-1",
      [makeEvidence()]
    );

    const result = await store.append(
      "session-1",
      [makeEvidence()]
    );

    assert.equal(result.addedCount, 0);
    assert.equal(result.duplicateCount, 1);
    assert.equal(result.totalRecords, 1);
  });
});

test("Isolates evidence between sessions", async () => {
  await withStore(async (store) => {
    await store.append(
      "student-a",
      [makeEvidence()]
    );

    const other =
      await store.load("student-b");

    assert.equal(other.records.length, 0);
  });
});

test("Rejects path traversal identifiers", async () => {
  await withStore(async (store) => {
    await assert.rejects(
      store.load("../private")
    );
  });
});

test("Rejects empty session identifiers", async () => {
  await withStore(async (store) => {
    await assert.rejects(store.load(""));
  });
});

test("Rejects absolute path identifiers", async () => {
  await withStore(async (store) => {
    await assert.rejects(
      store.load("C:\\private")
    );
  });
});

test("Rejects malformed stored JSON", async () => {
  await withStore(async (store, directory) => {
    await writeFile(
      join(directory, "broken.json"),
      "{invalid json",
      "utf8"
    );

    await assert.rejects(
      store.load("broken"),
      /invalid JSON/
    );
  });
});

test("Rejects invalid stored schema", async () => {
  await withStore(async (store, directory) => {
    await writeFile(
      join(directory, "invalid.json"),
      JSON.stringify({
        version: 99,
        records: [],
      }),
      "utf8"
    );

    await assert.rejects(
      store.load("invalid")
    );
  });
});

test("Preserves previous evidence after invalid append", async () => {
  await withStore(async (store) => {
    await store.append(
      "session-1",
      [makeEvidence()]
    );

    await assert.rejects(
      store.append(
        "session-1",
        [makeEvidence({ confidence: 2 })]
      )
    );

    const ledger =
      await store.load("session-1");

    assert.equal(ledger.records.length, 1);
  });
});

test("Supports concurrent evidence writes", async () => {
  await withStore(async (store) => {
    await Promise.all(
      Array.from(
        { length: 10 },
        (_, index) =>
          store.append(
            "session-1",
            [
              makeEvidence({
                subject: `Chapter ${index + 1}`,
              }),
            ]
          )
      )
    );

    const ledger =
      await store.load("session-1");

    assert.equal(ledger.records.length, 10);
  });
});

test("Serializes writes across store instances", async () => {
  await withStore(async (store, directory) => {
    const second =
      new EvidenceStore(directory);

    await Promise.all([
      store.append(
        "session-1",
        [makeEvidence({ subject: "Chapter 4" })]
      ),

      second.append(
        "session-1",
        [makeEvidence({ subject: "Chapter 9" })]
      ),
    ]);

    const ledger =
      await store.load("session-1");

    assert.equal(ledger.records.length, 2);
  });
});

test("Queries persistent evidence", async () => {
  await withStore(async (store) => {
    await store.append(
      "session-1",
      [
        makeEvidence(),
        makeEvidence({
          subject: "Chapter 4",
        }),
      ]
    );

    const records = await store.query(
      "session-1",
      { subject: "Chapter 4" }
    );

    assert.equal(records.length, 1);
  });
});

test("Summarizes persistent conflicts", async () => {
  await withStore(async (store) => {
    await store.append(
      "session-1",
      [
        makeEvidence(),
        makeEvidence({
          value: true,
          source: {
            sourceType: "official_syllabus",
            sourceName: "Official syllabus",
            sourceReference: "Page 4",
          },
          extractionMethod: "direct_text",
          confidence: 0.95,
          verificationStatus: "verified",
          verificationBasis:
            "Manually checked source.",
        }),
      ]
    );

    const summary =
      await store.summarize("session-1");

    assert.equal(summary.totalRecords, 2);
    assert.equal(summary.conflictCount, 1);
  });
});

test("Removes temporary files after successful writes", async () => {
  await withStore(async (store, directory) => {
    await store.append(
      "session-1",
      [makeEvidence()]
    );

    const files = await readdir(directory);

    assert.deepEqual(
      files,
      ["session-1.json"]
    );
  });
});

test("Deduplicates concurrent identical submissions", async () => {
  await withStore(async (store) => {
    await Promise.all(
      Array.from(
        { length: 5 },
        () =>
          store.append(
            "session-1",
            [makeEvidence()]
          )
      )
    );

    const ledger =
      await store.load("session-1");

    assert.equal(ledger.records.length, 1);
  });
});

test("Recovers write queue after failed operation", async () => {
  await withStore(async (store) => {
    await assert.rejects(
      store.append(
        "session-1",
        [makeEvidence({ confidence: -1 })]
      )
    );

    await store.append(
      "session-1",
      [makeEvidence()]
    );

    const ledger =
      await store.load("session-1");

    assert.equal(ledger.records.length, 1);
  });
});

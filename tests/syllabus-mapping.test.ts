import test from "node:test";
import assert from "node:assert/strict";

import {
  mapSyllabus,
  normalizeTopic,
  type SyllabusMappingInput,
} from "../agent/lib/documents/syllabus-mapping.ts";

function fixture(): SyllabusMappingInput {
  return {
    syllabusTopics: [
      {
        topicId: "T1",
        unitId: "U1",
        title: "Transfer functions",
        aliases: ["Transfer function"],
        evidenceIds: ["ev_fixture_1"],
      },
      {
        topicId: "T2",
        unitId: "U2",
        title: "Bode plots",
        aliases: ["Bode diagram"],
        evidenceIds: ["ev_fixture_2"],
      },
      {
        topicId: "T3",
        unitId: "U3",
        title: "State-space analysis",
        aliases: ["State space"],
        evidenceIds: ["ev_fixture_3"],
      },
    ],

    studentTopics: [
      {
        chapterId: "C1",
        title: "Transfer functions",
        materialStatus: "complete",
        mastery: 0.7,
      },
      {
        chapterId: "C2",
        title: "Bode diagram",
        materialStatus: "partial",
        mastery: 0.3,
      },
      {
        chapterId: "C13",
        title: "Chapter 13",
        materialStatus: "unknown",
        mastery: null,
      },
    ],
  };
}

test("Normalizes topic names", () => {
  assert.equal(
    normalizeTopic("  STATE-SPACE Analysis "),
    "state space analysis",
  );
});

test("Matches exact syllabus topic", () => {
  const result = mapSyllabus(fixture());

  assert.equal(
    result.mappings[0].mappingStatus,
    "matched",
  );
});

test("Matches syllabus aliases", () => {
  const result = mapSyllabus(fixture());

  assert.equal(
    result.mappings[1].matchedTopics[0].topicId,
    "T2",
  );
});

test("Preserves syllabus evidence identifiers", () => {
  const result = mapSyllabus(fixture());

  assert.deepEqual(
    result.mappings[0].matchedTopics[0].evidenceIds,
    ["ev_fixture_1"],
  );
});

test("Does not exclude unmatched chapters", () => {
  const result = mapSyllabus(fixture());

  assert.equal(
    result.mappings[2].syllabusStatus,
    "unverified",
  );
});

test("Detects uncovered syllabus topics", () => {
  const result = mapSyllabus(fixture());

  assert.equal(
    result.uncoveredSyllabusTopics[0].topicId,
    "T3",
  );
});

test("Calculates syllabus coverage correctly", () => {
  const result = mapSyllabus(fixture());

  assert.equal(result.coveragePercentage, 66.67);
});

test("Identifies partial and unknown materials", () => {
  const result = mapSyllabus(fixture());

  assert.equal(result.materialGaps.length, 2);
});

test("Preserves unknown mastery", () => {
  const result = mapSyllabus(fixture());

  assert.equal(result.mappings[2].mastery, null);
});

test("Recommends diagnostic for unknown mastery", () => {
  const result = mapSyllabus(fixture());

  assert.ok(
    result.mappings[2].recommendedActions.includes(
      "Run a diagnostic assessment."
    )
  );
});

test("Rejects duplicate syllabus topic IDs", () => {
  const input = fixture();

  input.syllabusTopics.push(
    input.syllabusTopics[0]
  );

  assert.throws(() => mapSyllabus(input));
});

test("Rejects duplicate chapter IDs", () => {
  const input = fixture();

  input.studentTopics.push(
    input.studentTopics[0]
  );

  assert.throws(() => mapSyllabus(input));
});

test("Detects ambiguous aliases", () => {
  const input = fixture();

  input.syllabusTopics[2].aliases = [
    "Bode diagram",
  ];

  const result = mapSyllabus(input);

  assert.equal(
    result.mappings[1].mappingStatus,
    "ambiguous",
  );
});

test("Supports multiple topics in one chapter", () => {
  const input = fixture();

  input.studentTopics[0].concepts = [
    "Bode plots",
    "State space",
  ];

  const result = mapSyllabus(input);

  assert.equal(
    result.mappings[0].matchedTopics.length,
    3,
  );
});

test("Does not double count syllabus coverage", () => {
  const input = fixture();

  input.studentTopics.push({
    chapterId: "C4",
    title: "Bode plots",
    materialStatus: "complete",
    mastery: 0.5,
  });

  const result = mapSyllabus(input);

  assert.equal(result.mappedSyllabusTopics, 2);
});

test("Rejects topics without evidence references", () => {
  const input = fixture();

  input.syllabusTopics[0].evidenceIds = [];

  assert.throws(() => mapSyllabus(input));
});

test("Preserves zero mastery", () => {
  const input = fixture();

  input.studentTopics[0].mastery = 0;

  const result = mapSyllabus(input);

  assert.equal(result.mappings[0].mastery, 0);
});

test("Detects missing material for matched topic", () => {
  const input = fixture();

  input.studentTopics[0].materialStatus = "missing";

  const result = mapSyllabus(input);

  assert.equal(
    result.mappings[0].syllabusStatus,
    "confirmed",
  );

  assert.ok(
    result.materialGaps.some(
      item => item.chapterId === "C1"
    )
  );
});
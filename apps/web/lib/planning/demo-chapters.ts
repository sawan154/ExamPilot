import type { Chapter } from "./planning-types";

export function getDemoChapters(): Chapter[] {
  return [
    {
      chapterId: "bode",
      title: "Bode plots",
      syllabusStatus: "confirmed",
      mastery: 0.25,

      pastPaperEvidence: {
        papersReviewed: 2,
        appearances: 2,
        observedMarks: [10, 10],
        sources: [
          "2022 fictional student report",
          "2023 fictional student report",
        ],
      },

      dependencyImportance: 0.8,
      evidenceConfidence: 0.7,
      materialStatus: "complete",
      estimatedStudyMinutes: 180,

      evidenceNotes: [
        "Fictional demonstration scenario.",
        "Historical marks are student-reported.",
        "Mastery and duration are illustrative estimates.",
      ],
    },

    {
      chapterId: "nyquist",
      title: "Nyquist criterion",
      syllabusStatus: "confirmed",
      mastery: 0,
      pastPaperEvidence: null,
      dependencyImportance: 0.8,
      evidenceConfidence: 0.8,
      materialStatus: "partial",
      estimatedStudyMinutes: 180,

      evidenceNotes: [
        "Fictional demonstration scenario.",
        "Student reports no prior knowledge.",
      ],
    },

    {
      chapterId: "root-locus",
      title: "Root locus",
      syllabusStatus: "confirmed",
      mastery: 0.5,
      pastPaperEvidence: null,
      dependencyImportance: 0.8,
      evidenceConfidence: 0.7,
      materialStatus: "partial",
      estimatedStudyMinutes: 180,

      evidenceNotes: [
        "Fictional demonstration scenario.",
        "Can follow teacher-led examples.",
        "Independent problem solving remains untested.",
      ],
    },

    {
      chapterId: "chapter-4",
      title: "Chapter 4",
      syllabusStatus: "confirmed",
      mastery: null,
      pastPaperEvidence: null,
      dependencyImportance: null,
      evidenceConfidence: 0.5,
      materialStatus: "missing",
      estimatedStudyMinutes: 120,

      evidenceNotes: [
        "Fictional demonstration scenario.",
        "Chapter notes are missing.",
        "Syllabus status is a demonstration assumption.",
      ],
    },

    {
      chapterId: "state-space",
      title: "State-space analysis",
      syllabusStatus: "confirmed",
      mastery: null,

      pastPaperEvidence: {
        papersReviewed: 2,
        appearances: 0,
        observedMarks: [],
        sources: [
          "2022 fictional student report",
          "2023 fictional student report",
        ],
      },

      dependencyImportance: 0.5,
      evidenceConfidence: 0.6,
      materialStatus: "partial",
      estimatedStudyMinutes: 120,

      evidenceNotes: [
        "Fictional demonstration scenario.",
        "Historical absence does not justify exclusion.",
      ],
    },

    {
      chapterId: "chapter-13",
      title: "Chapter 13",
      syllabusStatus: "unverified",
      mastery: null,
      pastPaperEvidence: null,
      dependencyImportance: null,
      evidenceConfidence: 0.2,
      materialStatus: "unknown",
      estimatedStudyMinutes: null,

      evidenceNotes: [
        "Fictional demonstration scenario.",
        "Conflicting class messages.",
        "Official syllabus verification required.",
      ],
    },
  ];
}
import type {
  StudentProfile,
} from "../exam-pilot/student-profile";

export const snehaProfile: StudentProfile = {
  studentName: "Sneha Kulkarni",
  subject: "Control Systems",

  currentTime: "2026-12-14T21:40:00+05:30",
  examTime: "2026-12-17T10:00:00+05:30",

  internalObtained: 18,
  internalMaximum: 30,
  externalMaximum: 70,

  passingTotal: 40,
  targetTotal: 60,

  additionalBufferMinutes: 480,

  commitments: [
    {
      name: "Monday night sleep",
      start: "2026-12-14T23:00:00+05:30",
      end: "2026-12-15T06:00:00+05:30",
      category: "sleep",
    },
    {
      name: "Tuesday laboratory",
      start: "2026-12-15T14:00:00+05:30",
      end: "2026-12-15T18:00:00+05:30",
      category: "academic",
    },
    {
      name: "Tuesday night sleep",
      start: "2026-12-15T23:00:00+05:30",
      end: "2026-12-16T06:00:00+05:30",
      category: "sleep",
    },
    {
      name: "Wednesday engagement",
      start: "2026-12-16T19:00:00+05:30",
      end: "2026-12-16T21:00:00+05:30",
      category: "personal",
    },
    {
      name: "Wednesday night sleep",
      start: "2026-12-16T23:00:00+05:30",
      end: "2026-12-17T06:00:00+05:30",
      category: "sleep",
    },
  ],
};

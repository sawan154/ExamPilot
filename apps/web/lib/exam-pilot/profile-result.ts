import type { StudentProfile } from "./student-profile";

export interface ProfileResult {
  ok: true;
  profile: StudentProfile;

  marks: {
    requiredToPass: number;
    requiredForTarget: number;
    passingPossible: boolean;
    targetPossible: boolean;
    maximumAchievableTotal: number;
    assumptions: string[];
  };

  time: {
    totalMinutes: number;
    blockedMinutes: number;
    protectedSleepMinutes: number;
    reservedBufferMinutes: number;
    availableStudyMinutes: number;
    totalDuration: string;
    availableStudyDuration: string;

    freeWindows: {
      start: string;
      end: string;
      durationMinutes: number;
    }[];

    warnings: string[];
  };

  warnings: string[];

  metadata: {
    calculationMode: "deterministic";
    aiUsed: false;
    calculatedAt: string;
  };
}

export const RESULT_STORAGE_KEY =
  "exam-pilot.profile-result.v1";

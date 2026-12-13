
import { defineTool } from "eve/tools";

import {
  generateStudyPlan,
  studyPlanInputSchema,
} from "../lib/study-planner.js";

export default defineTool({
  description:
    "Generate a realistic prioritized examination study " +
    "schedule using free windows from calculate_available_time " +
    "and chapter priorities from rank_chapters. " +
    "Respect the study budget, protected commitments, " +
    "breaks and personal buffers. Schedule material recovery, " +
    "syllabus verification, diagnostics, learning, independent " +
    "practice and revision. Do not schedule learning for " +
    "unverified syllabus topics or unavailable materials. " +
    "Report blocked topics and unscheduled tasks honestly.",

  inputSchema: studyPlanInputSchema,

  async execute(input) {
    return generateStudyPlan(input);
  },
});


import { defineTool } from "eve/tools";

import {
  rankChapters,
  chapterRankingInputSchema,
} from "../lib/chapter-ranking.js";

export default defineTool({
  description:
    "Rank examination chapters using official syllabus " +
    "relevance, historical examination evidence, student " +
    "mastery gaps, prerequisite importance and evidence " +
    "confidence. Keep material availability separate " +
    "from academic importance. Flag missing materials, " +
    "unverified syllabus claims and insufficient evidence. " +
    "Use null for unknown mastery, historical evidence, " +
    "dependency importance and study duration. " +
    "Never fabricate historical questions or marks. " +
    "Priority scores are heuristics, not examination " +
    "probabilities.",

  inputSchema: chapterRankingInputSchema,

  async execute(input) {
    return rankChapters(input);
  },
});

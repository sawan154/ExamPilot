import {
  questionBankSchema,
  type PracticeQuestion,
} from "./question-schema.ts";

type Difficulty = PracticeQuestion["difficulty"];

const chapterTitles = {
  bode: "Bode plots",
  nyquist: "Nyquist criterion",
  "root-locus": "Root locus",
  "state-space": "State-space analysis",
} as const;

type ChapterId = keyof typeof chapterTitles;

function mcq(
  chapterId: ChapterId,
  number: number,
  concept: string,
  difficulty: Difficulty,
  prompt: string,
  options: string[],
  correctIndex: number,
  hint: string,
  explanation: string
): PracticeQuestion {
  return {
    questionId: `${chapterId}-${number}`,
    chapterId,
    chapterTitle: chapterTitles[chapterId],
    concept,
    difficulty,
    type: "multiple_choice",
    prompt,

    maximumMarks:
      difficulty === "basic" ? 1 :
      difficulty === "intermediate" ? 2 : 3,

    options: options.map((text, index) => ({
      optionId: String.fromCharCode(65 + index),
      text,
    })),

    correctOptionId:
      String.fromCharCode(65 + correctIndex),

    hint,
    explanation,

    source: {
      kind: "curated_demo",
      reference:
        "ExamPilot curated Control Systems question bank v1",
    },
  };
}

function numerical(
  chapterId: ChapterId,
  number: number,
  concept: string,
  difficulty: Difficulty,
  prompt: string,
  correctValue: number,
  unit: string,
  absoluteTolerance: number,
  hint: string,
  explanation: string
): PracticeQuestion {
  return {
    questionId: `${chapterId}-${number}`,
    chapterId,
    chapterTitle: chapterTitles[chapterId],
    concept,
    difficulty,
    type: "numerical",
    prompt,

    maximumMarks:
      difficulty === "basic" ? 1 :
      difficulty === "intermediate" ? 2 : 3,

    correctValue,
    unit,
    absoluteTolerance,
    relativeTolerance: 0,

    hint,
    explanation,

    source: {
      kind: "curated_demo",
      reference:
        "ExamPilot curated Control Systems question bank v1",
    },
  };
}

const questions: PracticeQuestion[] = [

  // ========================================
  // BODE PLOTS
  // ========================================

  mcq(
    "bode", 1,
    "Magnitude representation",
    "basic",
    "Which expression converts a transfer function magnitude into decibels?",
    [
      "10 log10 |G(jw)|",
      "20 log10 |G(jw)|",
      "20 ln |G(jw)|",
      "10 |G(jw)|",
    ],
    1,
    "The magnitude is an amplitude ratio.",
    "Amplitude ratios are converted to decibels using 20 log10 of the magnitude."
  ),

  numerical(
    "bode", 2,
    "Magnitude representation",
    "basic",
    "Calculate the magnitude in decibels when |G(jw)| = 10.",
    20, "dB", 0.01,
    "Use 20 log10 of the magnitude.",
    "20 log10(10) = 20 dB."
  ),

  mcq(
    "bode", 3,
    "Asymptotic slopes",
    "basic",
    "What slope does a single pole at the origin contribute to the Bode magnitude plot?",
    [
      "+20 dB/decade",
      "0 dB/decade",
      "-20 dB/decade",
      "-40 dB/decade",
    ],
    2,
    "A pole at the origin behaves as an integrator.",
    "The magnitude of 1/jw is inversely proportional to frequency, producing -20 dB/decade."
  ),

  numerical(
    "bode", 4,
    "Asymptotic slopes",
    "intermediate",
    "For G(s) = 10 / [(1+s)(1+s/10)], determine the asymptotic magnitude slope above both corner frequencies.",
    -40, "dB/decade", 0.01,
    "Each first-order pole contributes its own slope.",
    "Both poles contribute -20 dB/decade, giving a total slope of -40 dB/decade."
  ),

  numerical(
    "bode", 5,
    "Phase response",
    "intermediate",
    "Find the phase angle of G(s) = 1/(1+s) at w = 1 rad/s.",
    -45, "degrees", 0.1,
    "The phase is -arctan(w).",
    "At w = 1, the phase is -arctan(1) = -45 degrees."
  ),

  numerical(
    "bode", 6,
    "Stability margins",
    "intermediate",
    "At the gain crossover frequency, the open-loop phase is -135 degrees. Calculate the phase margin.",
    45, "degrees", 0.1,
    "Phase margin is measured relative to -180 degrees.",
    "Phase margin = 180 + (-135) = 45 degrees."
  ),

  numerical(
    "bode", 7,
    "Stability margins",
    "advanced",
    "At the phase crossover frequency, the open-loop magnitude is 0.25. Calculate the gain margin in dB.",
    12.0412, "dB", 0.1,
    "First calculate the reciprocal of the magnitude.",
    "Gain margin = 1/0.25 = 4. In decibels, 20 log10(4) is approximately 12.04 dB."
  ),

  numerical(
    "bode", 8,
    "Crossover frequency",
    "advanced",
    "For G(s) = 2/(1+s), calculate the gain crossover frequency.",
    Math.sqrt(3), "rad/s", 0.02,
    "Set 2/sqrt(1+w^2) equal to one.",
    "The unity-magnitude condition gives 4 = 1+w^2, so w = sqrt(3) rad/s."
  ),

  // ========================================
  // NYQUIST CRITERION
  // ========================================

  mcq(
    "nyquist", 1,
    "Critical point",
    "basic",
    "Which point is critical in the Nyquist stability criterion for standard negative feedback?",
    ["0+j0", "1+j0", "-1+j0", "0+j1"],
    2,
    "Consider the characteristic equation 1+L(s)=0.",
    "The characteristic equation becomes zero when the loop transfer function equals -1."
  ),

  mcq(
    "nyquist", 2,
    "Frequency response",
    "basic",
    "A Nyquist plot primarily represents which quantity?",
    [
      "Closed-loop step response",
      "Open-loop frequency response in the complex plane",
      "Root locus as gain varies",
      "Time-domain impulse response",
    ],
    1,
    "Think about evaluating the loop transfer function along a frequency contour.",
    "A Nyquist plot maps the Nyquist contour through the open-loop transfer function."
  ),

  mcq(
    "nyquist", 3,
    "Stability criterion",
    "intermediate",
    "An open-loop system has no right-half-plane poles and its Nyquist plot makes no net encirclements of -1. Assuming the plot avoids -1 and the criterion applies, what is the closed-loop stability?",
    [
      "Stable",
      "Unstable",
      "Always marginally stable",
      "Impossible to determine",
    ],
    0,
    "Use the relation between open-loop poles, encirclements and closed-loop poles.",
    "With P=0 and N=0, the number of right-half-plane closed-loop poles is zero."
  ),

  numerical(
    "nyquist", 4,
    "Encirclement calculation",
    "intermediate",
    "Using clockwise encirclements as positive and N=Z-P, find Z when P=2 and N=-2.",
    0, "poles", 0,
    "Rearrange the equation to Z=N+P.",
    "Z = -2+2 = 0, so there are no right-half-plane closed-loop poles."
  ),

  numerical(
    "nyquist", 5,
    "Encirclement calculation",
    "intermediate",
    "Using clockwise encirclements as positive, an open-loop system has P=1 and N=2. Find the number of right-half-plane closed-loop poles.",
    3, "poles", 0,
    "Apply Z=N+P.",
    "Z=2+1=3, indicating an unstable closed-loop system."
  ),

  mcq(
    "nyquist", 6,
    "Critical point",
    "intermediate",
    "What does a Nyquist plot passing exactly through -1 indicate?",
    [
      "Guaranteed asymptotic stability",
      "A zero of the characteristic equation on the mapped contour",
      "Zero open-loop gain at every frequency",
      "Infinite phase margin",
    ],
    1,
    "Evaluate 1+L(s) at L(s)=-1.",
    "The characteristic equation vanishes on the contour, so ordinary strict-stability counting requires special treatment."
  ),

  numerical(
    "nyquist", 7,
    "Encirclement calculation",
    "advanced",
    "An open-loop system has three right-half-plane poles. With clockwise encirclements positive and N=Z-P, what signed N is required for closed-loop stability?",
    -3, "encirclements", 0,
    "For closed-loop stability, set Z=0.",
    "N=0-3=-3, corresponding to three net counterclockwise encirclements."
  ),

  mcq(
    "nyquist", 8,
    "Contour interpretation",
    "advanced",
    "Why must a Nyquist contour be modified when the open-loop transfer function has a pole on the imaginary axis?",
    [
      "To eliminate all closed-loop poles",
      "To make the transfer function purely real",
      "To avoid passing directly through a singularity",
      "To force the gain margin to unity",
    ],
    2,
    "The transfer function is undefined at its poles.",
    "An indentation avoids the singularity and permits appropriate application of the argument principle."
  ),

  // ========================================
  // ROOT LOCUS
  // ========================================

  mcq(
    "root-locus", 1,
    "Branch rules",
    "basic",
    "The number of root locus branches equals which quantity?",
    [
      "Number of open-loop zeros",
      "Number of open-loop poles",
      "Number of real-axis segments",
      "Number of asymptotes",
    ],
    1,
    "Each branch starts at an open-loop pole.",
    "There is one root locus branch for each open-loop pole."
  ),

  numerical(
    "root-locus", 2,
    "Branch rules",
    "basic",
    "An open-loop transfer function has four poles and two finite zeros. How many branches approach infinity?",
    2, "branches", 0,
    "Subtract the number of finite zeros from the number of poles.",
    "The number of branches approaching infinity is n-m=4-2=2."
  ),

  mcq(
    "root-locus", 3,
    "Real-axis criterion",
    "intermediate",
    "For positive gain, a point on the real axis belongs to the root locus when the number of real open-loop poles and zeros to its right is:",
    ["Even", "Odd", "Always zero", "Always two"],
    1,
    "Apply the angle condition along the real axis.",
    "An odd number of real poles and zeros to the right satisfies the positive-gain angle criterion."
  ),

  numerical(
    "root-locus", 4,
    "Asymptote centroid",
    "intermediate",
    "Find the asymptote centroid for poles at 0, -2 and -4, with no finite zeros.",
    -2, "", 0.01,
    "Use (sum of poles - sum of zeros)/(n-m).",
    "The centroid is (0-2-4)/3=-2."
  ),

  numerical(
    "root-locus", 5,
    "Asymptote angles",
    "intermediate",
    "For a system with three poles and no finite zeros, find the smallest positive asymptote angle.",
    60, "degrees", 0.1,
    "Use (2q+1)180/(n-m), starting with q=0.",
    "The first asymptote angle is 180/3=60 degrees."
  ),

  numerical(
    "root-locus", 6,
    "Breakaway points",
    "advanced",
    "For unity negative feedback with G(s)=K/[s(s+4)], find the real-axis breakaway point.",
    -2, "", 0.01,
    "Express K as a function of s and differentiate.",
    "K=-s(s+4). Setting dK/ds=-2s-4=0 gives s=-2."
  ),

  numerical(
    "root-locus", 7,
    "Magnitude condition",
    "advanced",
    "For unity negative feedback with G(s)=K/[s(s+4)], find K when a closed-loop pole is located at s=-1.",
    3, "", 0.01,
    "Substitute s=-1 into s(s+4)+K=0.",
    "(-1)(3)+K=0, so K=3."
  ),

  mcq(
    "root-locus", 8,
    "Angle condition",
    "intermediate",
    "For positive gain and standard negative feedback, the root locus angle condition is:",
    [
      "0 degrees only",
      "An even multiple of 180 degrees",
      "An odd multiple of 180 degrees",
      "Always 90 degrees",
    ],
    2,
    "The loop transfer function must equal a negative real number.",
    "The angle of the loop transfer function must be (2q+1)180 degrees."
  ),

  // ========================================
  // STATE-SPACE ANALYSIS
  // ========================================

  mcq(
    "state-space", 1,
    "State equations",
    "basic",
    "Which is the standard continuous-time linear state equation?",
    [
      "x = Ay+Bu",
      "dx/dt = Ax+Bu",
      "y = Ax+Bu",
      "dx/dt = Cy+Du",
    ],
    1,
    "The equation describes the rate of change of the state.",
    "The continuous-time state equation is dx/dt=Ax+Bu."
  ),

  mcq(
    "state-space", 2,
    "Output equations",
    "basic",
    "Which is the standard output equation?",
    [
      "y = Cx+Du",
      "y = Ax+Bu",
      "y = dx/dt",
      "y = Bx+Au",
    ],
    0,
    "The output is a combination of states and direct input feedthrough.",
    "The output equation is y=Cx+Du."
  ),

  numerical(
    "state-space", 3,
    "Matrix dimensions",
    "basic",
    "A system has four state variables. How many rows does its state matrix A contain?",
    4, "rows", 0,
    "The state matrix is n by n.",
    "With four state variables, A is a 4 by 4 matrix."
  ),

  mcq(
    "state-space", 4,
    "Internal stability",
    "intermediate",
    "A continuous-time linear system is internally asymptotically stable when:",
    [
      "All eigenvalues of A have positive real parts",
      "All eigenvalues of A have negative real parts",
      "All eigenvalues of A are zero",
      "The determinant of A is always positive",
    ],
    1,
    "Consider the exponential behaviour of each natural mode.",
    "All natural modes decay asymptotically when every eigenvalue has a strictly negative real part."
  ),

  mcq(
    "state-space", 5,
    "Controllability",
    "intermediate",
    "For an n-state linear time-invariant system, which condition establishes complete controllability?",
    [
      "rank(B)=1",
      "rank(A)=0",
      "rank([B AB ... A^(n-1)B])=n",
      "rank(C)=n",
    ],
    2,
    "Construct the controllability matrix using A and B.",
    "Complete controllability requires the controllability matrix to have full row rank n."
  ),

  mcq(
    "state-space", 6,
    "Observability",
    "intermediate",
    "Complete observability requires which condition?",
    [
      "The observability matrix has rank n",
      "The input matrix is zero",
      "Every state is directly measured",
      "The state matrix is diagonal",
    ],
    0,
    "Observability concerns reconstruction of the initial state from output measurements.",
    "Complete observability requires full column rank of the observability matrix."
  ),

  numerical(
    "state-space", 7,
    "State transition",
    "advanced",
    "For dx/dt=-2x with x(0)=1, calculate x(1).",
    Math.exp(-2), "", 0.001,
    "The natural response is x(t)=exp(At)x(0).",
    "The response is exp(-2t). At t=1, x is approximately 0.1353."
  ),

  numerical(
    "state-space", 8,
    "Transfer function",
    "advanced",
    "For the scalar system A=-2, B=1, C=3 and D=0, calculate the DC gain.",
    1.5, "", 0.01,
    "Use G(s)=C(sI-A)^(-1)B+D and set s=0.",
    "G(s)=3/(s+2), so G(0)=3/2=1.5."
  ),
];

const QUESTION_BANK =
  questionBankSchema.parse(questions);

export const QUESTION_BANK_VERSION =
  "control-systems-v1";

export function getPracticeQuestions(
  chapterId: string
): PracticeQuestion[] {
  return structuredClone(
    QUESTION_BANK.filter(
      question => question.chapterId === chapterId
    )
  );
}

export function getPracticeQuestion(
  questionId: string
): PracticeQuestion | undefined {
  const question = QUESTION_BANK.find(
    item => item.questionId === questionId
  );

  return question
    ? structuredClone(question)
    : undefined;
}

export function getPracticeChapters() {
  return Object.entries(chapterTitles).map(
    ([chapterId, chapterTitle]) => ({
      chapterId,
      chapterTitle,

      questionCount:
        QUESTION_BANK.filter(
          question => question.chapterId === chapterId
        ).length,

      source: "curated_demo" as const,
    })
  );
}

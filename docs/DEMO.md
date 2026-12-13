# ExamPilot — Hackathon Demonstration

**Problem Statement 31: The Night Before the Exam**

**Duration:** 5 minutes

## 00:00–00:30 — Problem Introduction

**Screen:** ExamPilot dashboard.

**Narration:**

Imagine an engineering student with an examination in less than three days. She has incomplete notes, conflicting classroom information, laboratory commitments and uncertainty about which chapters to study.

A conventional chatbot can explain individual concepts, but the student needs something more important: a reliable preparation strategy that adapts as her circumstances change.

We built ExamPilot, an evidence-aware academic preparation agent powered by the Eve framework.

## 00:30–01:10 — Student Intelligence

**Screen:** Overview and student profile.

**Actions:**

- Display Sneha's demonstration profile.
- Show examination deadline and internal marks.
- Highlight passing and target requirements.
- Show available preparation time.

**Narration:**

Our demonstration follows Sneha, an engineering student preparing for Control Systems.

She has 18 internal marks and needs another 22 marks to pass, or 42 marks to achieve her target.

Although her examination is more than 60 hours away, ExamPilot accounts for laboratory commitments, personal commitments, protected sleep and buffer time.

Her realistic study budget is only 25 hours and 20 minutes.

These calculations are performed by deterministic engines, not estimated by a language model.

## 01:10–01:50 — Material Intelligence

**Screen:** Materials workspace.

**Actions:**

- Display the synthetic syllabus PDF.
- Display clear and blurred note images.
- Show document inspection results.
- Highlight the potential blur warning.

**Narration:**

Students rarely have perfectly organized academic materials.

ExamPilot extracts PDF content, preserves page-level references and identifies potential image-quality problems.

Its evidence architecture distinguishes official information, historical examination observations, student reports and classroom rumours.

For example, a rumour that State-space analysis will not appear cannot automatically override a confirmed syllabus.

The system identifies uncertainty instead of inventing missing information.

## 01:50–02:40 — Intelligent Study Planning

**Screen:** Study Plan workspace.

**Actions:**

- Display the demonstration chapter collection.
- Generate or display chapter priorities.
- Show Bode plots and Nyquist criterion.
- Highlight missing Chapter 4 materials.
- Highlight unverified Chapter 13.
- Display the generated timetable.

**Narration:**

ExamPilot ranks chapters using syllabus relevance, historical examination evidence, mastery gaps, conceptual dependencies and evidence confidence.

Historical appearances influence priorities but are not treated as guarantees.

Missing materials trigger recovery activities. Unverified chapters require confirmation before normal study allocation.

The resulting timetable includes learning, practice, revision, breaks and personal buffer.

Every scheduled activity must fit within the student's available time windows.

## 02:40–03:20 — Intelligent Assessment

**Screen:** Practice workspace and assessment results.

**Actions:**

- Open a Root locus assessment.
- Demonstrate an independent answer and an assisted answer.
- Display a completed assessment result.
- Highlight weak concepts and remediation recommendations.

**Narration:**

Reading a chapter does not necessarily mean understanding it.

ExamPilot distinguishes independent answers from answers completed using hints or solutions.

It calculates raw examination marks separately from mastery evidence.

If Sneha can follow a teacher's Root locus solution but cannot solve a problem independently, the system identifies this weakness and recommends additional practice.

## 03:20–04:10 — Adaptive Replanning

**Screen:** Study Plan — Adaptive Replanning.

**Actions:**

- Enter a two-hour loss of future study time.
- Import an eligible recent assessment, if available.
- Preserve previously completed learning.
- Generate a revised plan preview.
- Compare the original and revised study budgets.
- Apply the revised plan.
- Show plan history.

**Narration:**

Real preparation rarely follows the original timetable.

Suppose Sneha loses another two hours and discovers that her Root locus understanding is weaker than expected.

ExamPilot recalculates the remaining preparation budget, preserves completed work and incorporates new mastery evidence.

It generates a revised timetable rather than asking the student to start again.

Every applied revision creates a new plan version, allowing the student to inspect previous decisions.

This closes the feedback loop between planning, assessment and academic progress.

## 04:10–04:40 — Eve Agent Architecture

**Screen:** AI Tutor and architecture documentation.

**Actions:**

- Open the AI Tutor.
- Display the academic context synchronization panel.
- Show the existing successful Material Auditor conversation.
- Highlight the specialist workflow and structured results.

**Narration:**

The intelligence behind ExamPilot is implemented using Eve.

Our architecture contains a primary academic agent, a specialized Material Auditor, seventeen custom tools and three academic skills.

The agent interprets academic information, while deterministic tools handle calculations and scheduling.

The tutor can receive the student's current academic context, including marks requirements, study plans and assessment results.

## 04:40–05:00 — Conclusion

**Screen:** Overview or Progress dashboard.

**Narration:**

ExamPilot combines evidence-aware reasoning, realistic planning, measurable assessment and adaptive decision-making.

Our implementation has passed 347 automated tests, both TypeScript checks and both production builds.

We are not simply building an AI that answers questions.

We are building an AI that helps students decide what to study, why it matters and when to change their strategy.

That is ExamPilot.

---

## Demonstration Preparation

- Load the fictional Sneha profile.
- Prepare the demonstration documents.
- Ensure a valid study plan is available.
- Prepare an assessment result for demonstration.
- Ensure a recent assessment is eligible for import if demonstrating assessment-driven replanning.
- Retain the successful Material Auditor conversation.
- Verify OpenRouter availability before attempting live AI operations.
- Close unnecessary applications and browser tabs.
- Rehearse the presentation within five minutes.

## Contingency Plan

If the free AI provider becomes unavailable, demonstrate the deterministic academic workspaces and previously generated AI results.

Clearly identify previously generated results as recorded outputs rather than live execution.

Do not claim that complete frontend attachment-to-agent analysis has been verified unless the full workflow is successfully demonstrated.

## Technical Results

- 347 automated tests passed.
- Zero failed or skipped tests.
- Seventeen custom academic tools.
- Three agent skills.
- One specialist subagent.
- Thirty-two curated Control Systems questions.
- Successful Eve and Next.js production builds.

All demonstration academic records are synthetic or illustrative.
# ExamPilot

### From exam panic to an actionable study strategy.

**Problem Statement 31 — The Night Before the Exam**

ExamPilot is an evidence-aware, adaptive AI examination preparation assistant built using the Eve agent framework. It helps students transform fragmented academic materials, uncertain information, limited preparation time, and incomplete subject knowledge into a structured study strategy.

## The Problem

Students approaching examinations frequently face:

- Incomplete and scattered study materials.
- Unreadable handwritten notes.
- Conflicting syllabus information and classroom rumours.
- Limited preparation time and competing commitments.
- Uncertainty about which chapters to prioritize.
- Overconfidence in topics they cannot solve independently.
- Study plans that become obsolete when circumstances change.

Traditional AI chatbots provide explanations but do not necessarily maintain a consistent, measurable preparation strategy.

ExamPilot addresses this problem through evidence management, deterministic academic calculations, intelligent assessment, and adaptive planning.

## Key Features

| Feature | Capability |
|---|---|
| Student onboarding | Captures examination requirements, marks, deadlines and commitments |
| Marks intelligence | Calculates minimum passing marks and target requirements |
| Time intelligence | Calculates realistic preparation time while accounting for protected commitments |
| Document intelligence | Extracts PDF text and identifies potential image-quality problems |
| Evidence ledger | Records academic claims, provenance and verification status |
| Conflict resolution | Evaluates competing claims using source authority and verification |
| Chapter prioritization | Combines syllabus relevance, historical evidence, mastery and dependencies |
| Study planning | Generates structured learning, practice and revision sessions |
| Intelligent practice | Evaluates independent and assisted answers differently |
| Adaptive replanning | Revises schedules following lost time, recovered materials or assessment results |
| Progress tracking | Preserves assessment history, completed work and plan versions |
| AI Tutor | Provides contextual academic assistance through the Eve framework |

## Architecture

ExamPilot combines probabilistic AI reasoning with deterministic academic engines.

```mermaid
flowchart TD
    A[Student] --> B[ExamPilot Web Workspace]
    B --> C[ExamPilot Root Agent]
    B --> D[Deterministic Academic APIs]
    C --> E[Material Auditor Subagent]
    C --> F[Academic Tools]
    F --> G[Evidence Ledger]
    F --> H[Document Registry]
    F --> I[Progress State]
    D --> J[Ranking and Planning Engines]
    D --> K[Assessment Engine]
    J --> L[Versioned Study Plans]
    K --> L
    L --> B
    B --> C
```

### Agent Architecture

- One primary ExamPilot agent.
- One specialized Material Auditor subagent.
- Seventeen custom academic tools.
- Three specialized agent skills.
- Structured workflow-based delegation.
- Session-scoped evidence, document and progress state.

### Agent Skills

- Material auditing
- Examination strategy
- Active recall

### Deterministic Engines

Critical calculations are implemented in TypeScript rather than relying entirely on language-model arithmetic.

These include marks requirements, available preparation time, chapter ranking, timetable generation, objective assessment and adaptive replanning.

## Demonstration Scenario

ExamPilot includes a fictional Control Systems examination scenario involving Sneha, an engineering student facing an examination on Thursday morning.

| Parameter | Value |
|---|---|
| Total preparation window | 60 hours 20 minutes |
| Protected sleep | 21 hours |
| Laboratory commitment | 4 hours |
| Personal commitment | 2 hours |
| Reserved buffer | 8 hours |
| Available study time | 25 hours 20 minutes |
| Internal marks | 18/30 |
| External examination | 70 marks |
| External marks required to pass | 22 |
| External marks required for target | 42 |

The system distinguishes confirmed syllabus topics from unverified rumours, prioritizes weak academic concepts, identifies missing materials and revises the study plan when new information becomes available.

The demonstration scenario and syllabus fixture are synthetic and are not authenticated university records.

## Technology Stack

| Layer | Technology |
|---|---|
| Agent framework | Eve 1.11.0 |
| Programming language | TypeScript |
| Runtime | Node.js 24 |
| Frontend | Next.js, React |
| Styling | Tailwind CSS |
| Validation | Zod |
| AI provider | OpenRouter |
| AI model | NVIDIA Nemotron free model |
| PDF processing | unpdf |
| Image processing | Sharp |
| Browser persistence | IndexedDB and localStorage |
| Testing | Node.js native test runner |
| Version control | Git |

## Getting Started

### Prerequisites

- Node.js 24.x
- npm
- Git
- An OpenRouter API key for live AI functionality

### Installation

Clone or extract the repository and open its root directory.

```bash
npm ci
```

Create a local environment file from `.env.example`.

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Configure the following variables:

```env
OPENROUTER_API_KEY=your_openrouter_api_key
EXAM_PILOT_AUTH_TOKEN=your_random_authentication_token
```

Use a randomly generated authentication token containing at least 32 characters.

Never commit the populated environment file.

### Development

```bash
npm run dev:web
```

Open:

http://localhost:3000

### Production Build

```bash
npm run build
npm run build:web
```

Start the production web application:

```bash
npm run start:web
```

The standalone Eve backend can also be started using:

```bash
npm run start -- --host 127.0.0.1 --port 2000 --no-schedules
```

## Testing

Run the automated regression suite:

```bash
npm run test
```

Run TypeScript validation:

```bash
npm run typecheck
npm run typecheck:web
```

### Verified Development Results

| Verification | Result |
|---|---|
| Automated tests | 347 passed |
| Failed tests | 0 |
| Skipped tests | 0 |
| Core TypeScript validation | Passed |
| Frontend TypeScript validation | Passed |
| Eve production build | Passed |
| Next.js production build | Passed |

Testing covers academic calculations, evidence integrity, document provenance, conflict resolution, PDF extraction, image inspection, assessment reliability, progress tracking and scheduling constraints.

## Repository Structure

```text
exam-pilot/
├── agent/
│   ├── agent.ts
│   ├── instructions.md
│   ├── channels/
│   ├── lib/
│   ├── skills/
│   ├── subagents/
│   └── tools/
├── apps/
│   └── web/
├── fixtures/
│   └── documents/
├── scripts/
├── tests/
├── .env.example
├── package.json
├── package-lock.json
└── README.md
```

## Responsible Academic Intelligence

ExamPilot follows several design principles:

- Historical examination appearances are not guarantees of future questions.
- Classroom rumours cannot automatically override verified official information.
- Completing a study session does not establish academic mastery.
- Assisted answers provide weaker mastery evidence than independent answers.
- Missing information is identified explicitly rather than fabricated.
- Study plans preserve declared sleep and fixed commitments.
- Priority scores are planning heuristics, not examination probabilities.
- Material quality indicators do not automatically establish handwriting readability.

## Current Limitations

ExamPilot is a hackathon prototype rather than a fully deployed academic platform.

- Live AI functionality depends on OpenRouter availability and free-model rate limits.
- The curated practice bank currently contains 32 Control Systems questions across four topics.
- Browser workspace data is stored locally.
- Browser workspace state and agent evidence state are separate, with explicit context synchronization.
- Scanned PDFs and unclear handwritten notes may require additional visual review.
- Frontend attachment submission has received server acceptance, but the complete attachment-to-analysis workflow requires further end-to-end verification.
- Production builds have passed; final production runtime verification remains pending.
- Study priorities and mastery estimates support academic decisions but cannot guarantee examination outcomes.

## Vision

ExamPilot aims to move beyond conventional AI tutoring by combining academic evidence, realistic time management, measurable learning progress and adaptive decision-making.

The goal is not merely to answer a student's questions.

It is to help the student decide what to study, why it matters, how much time to allocate and when to change strategy.
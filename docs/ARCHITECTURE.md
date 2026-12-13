# ExamPilot — Technical Architecture

## 1. System Overview

ExamPilot is a hybrid agentic academic preparation system that combines language-model reasoning with deterministic computational engines.

The architecture separates academic interpretation from critical calculations, allowing the system to provide flexible assistance while maintaining measurable and reproducible academic decisions.

### Architectural Objectives

- Evidence-grounded academic reasoning.
- Reliable mathematical calculations.
- Realistic examination preparation schedules.
- Specialized agent delegation.
- Adaptive decision-making.
- Explicit uncertainty management.
- Modular and testable implementation.

## 2. High-Level Architecture

```mermaid
flowchart TD
    U[Student] --> W[Next.js Web Application]
    W --> A[ExamPilot Root Agent]
    W --> API[Deterministic APIs]
    A --> M[Material Auditor Subagent]
    A --> T[Academic Tools]
    A --> S[Agent Skills]
    T --> E[Evidence Ledger]
    T --> D[Document Registry]
    T --> P[Progress State]
    API --> R[Chapter Ranking]
    API --> SP[Study Planner]
    API --> Q[Assessment Engine]
    API --> RP[Adaptive Replanner]
    R --> SP
    Q --> RP
    SP --> RP
    RP --> V[Versioned Study Plans]
    V --> W
    W --> B[Browser Persistence]
```

The web application supports deterministic academic operations independently of live AI availability. The Eve agent provides contextual reasoning, document interpretation and specialist delegation.

## 3. Agent Architecture

### 3.1 ExamPilot Root Agent

The root agent acts as the primary academic decision-making interface.

Responsibilities include:

- Understanding student requirements.
- Selecting appropriate academic tools.
- Coordinating specialist analysis.
- Interpreting academic evidence.
- Identifying uncertainty and conflicting information.
- Explaining study priorities.
- Supporting examination preparation.
- Recommending changes based on new evidence.

The root agent uses the OpenRouter-compatible model interface and a free NVIDIA Nemotron model.

### 3.2 Material Auditor Subagent

The Material Auditor specializes in structured academic material analysis.

Its responsibilities include:

- Identifying syllabus topics.
- Extracting historical examination observations.
- Identifying missing academic materials.
- Separating material availability from student mastery.
- Identifying potential contradictions.
- Proposing evidence records.
- Reporting limitations and clarification requirements.

The specialist returns structured results through an Eve workflow.

Proposed evidence is not automatically persisted. The root agent remains responsible for evaluating and recording appropriate evidence.

### 3.3 Agent Skills

ExamPilot contains three specialized skills.

| Skill | Responsibility |
|---|---|
| Material auditing | Academic source interpretation and evidence handling |
| Exam strategy | Prioritization, marks requirements and preparation decisions |
| Active recall | Independent practice, mastery evaluation and remediation |

## 4. Custom Academic Tools

ExamPilot implements seventeen custom tools.

| Tool | Responsibility |
|---|---|
| calculate_marks | Calculate passing and target requirements |
| calculate_available_time | Calculate realistic preparation time |
| rank_chapters | Determine academic preparation priorities |
| generate_study_plan | Generate structured study sessions |
| evaluate_quiz | Evaluate performance and mastery evidence |
| replan_study | Adapt preparation strategy |
| ingest_pdf | Extract PDF text and page-level metadata |
| inspect_note_image | Inspect image quality and produce a visual preview |
| record_evidence | Record academic evidence |
| query_evidence | Retrieve relevant evidence |
| summarize_evidence | Summarize evidence and conflicts |
| map_syllabus | Map student materials to syllabus topics |
| analyze_past_papers | Calculate historical examination observations |
| resolve_conflicts | Evaluate contradictory academic claims |
| audit_materials | Delegate structured analysis to the specialist |
| record_progress | Record completed academic activities |
| get_progress | Retrieve learning and assessment progress |

Tools use validated input schemas and structured outputs to reduce invalid or inconsistent operations.

## 5. Document Intelligence

### 5.1 PDF Processing

PDF ingestion uses local extraction through unpdf.

The processing pipeline includes:

1. File validation.
2. SHA-256 fingerprint generation.
3. Page-level text extraction.
4. Page classification.
5. Visual review requirement detection.
6. Document registry updates.
7. Source-reference generation.

PDF pages are classified as digital text, scanned, mixed-content or insufficient-text pages.

The system does not assume that extracted text represents all visual content.

### 5.2 Image Processing

Image inspection uses Sharp.

The system evaluates:

- Image dimensions.
- Brightness.
- Contrast.
- Potential blur or sparse content.
- Orientation.
- Preview size.

Image quality measurements are heuristic indicators rather than definitive handwriting readability assessments.

### 5.3 Document Registry

The document registry records document identifiers, file metadata and processed pages.

Evidence references containing document identifiers are validated against the registry.

This prevents references to unknown documents or pages that have not been processed.

Registry validation does not independently prove that every extracted academic claim is semantically correct.

## 6. Evidence Intelligence

### 6.1 Evidence Ledger

The evidence ledger maintains structured academic claims.

Each evidence record contains:

- Claim category.
- Subject and predicate.
- Claim value.
- Academic context.
- Source information.
- Extraction method.
- Confidence.
- Verification status.
- Supporting notes.

Stable identifiers and fingerprints support deduplication and traceability.

### 6.2 Verification States

| State | Meaning |
|---|---|
| Unverified | Insufficient supporting evidence |
| Provisional | Tentative evidence requiring confirmation |
| Verified | Evidence with a documented verification basis |
| Disputed | Evidence involved in unresolved disagreement |
| Rejected | Evidence excluded from active consideration |

Classroom rumours and unsupported inference cannot automatically become verified evidence.

### 6.3 Conflict Resolution

Conflict resolution considers source authority, verification status and the academic category of a claim.

For example, a verified official syllabus generally has greater authority regarding syllabus membership than a classroom message.

Conflicting verified sources or equally authoritative contradictory claims remain unresolved when the available evidence is insufficient.

## 7. Deterministic Academic Engines

### 7.1 Marks Engine

The marks engine calculates the external examination marks required for passing and achieving a target.

For the demonstration scenario:

- Internal marks: 18/30.
- External examination maximum: 70.
- Overall passing requirement: 40/100.
- Target: 60/100.
- Required external marks to pass: 22.
- Required external marks for target: 42.

The engine also supports a separate external passing requirement when supplied.

### 7.2 Time Intelligence

Available study time is calculated by subtracting fixed commitments and reserved buffer time from the preparation window.

Overlapping commitments are merged to prevent double counting.

The demonstration scenario provides 60 hours and 20 minutes of total preparation time.

After protecting sleep, laboratory commitments, personal commitments and buffer time, the available study budget is 25 hours and 20 minutes.

### 7.3 Chapter Ranking

The ranking engine uses a weighted heuristic.

| Factor | Weight |
|---|---:|
| Syllabus relevance | 30% |
| Historical examination evidence | 25% |
| Mastery gap | 25% |
| Dependency importance | 10% |
| Evidence confidence | 10% |

Priority score:

P = 100 × (0.30S + 0.25H + 0.25G + 0.10D + 0.10C)

Where:

- S represents syllabus relevance.
- H represents historical examination evidence.
- G represents the student mastery gap.
- D represents dependency importance.
- C represents evidence confidence.

Unknown inputs use explicitly defined fallback values.

Unverified topics require verification before normal study allocation. Officially excluded topics are not scheduled.

The priority score is not a probability of appearing in the examination.

### 7.4 Study Planning

The study planner allocates academic activities within available time windows.

Supported activities include:

- Learning.
- Practice.
- Diagnostic assessment.
- Material recovery.
- Syllabus verification.
- Revision.
- Breaks.
- Personal buffer.

The planner validates scheduling constraints, prevents overlapping sessions and reports unscheduled workload.

### 7.5 Assessment Engine

The assessment engine distinguishes examination-style raw marks from mastery evidence.

Independent answers provide stronger evidence than assisted answers.

| Assistance level | Evidence multiplier |
|---|---:|
| Independent | 1.0 |
| Hint-assisted | 0.6 |
| Solution-assisted | 0.2 |

Assessment evidence also considers difficulty, attempted-question count, concept coverage and independence.

Unanswered questions reduce raw examination marks but do not automatically establish conceptual weakness.

Mastery updates combine previous mastery estimates with new assessment evidence.

### 7.6 Adaptive Replanning

Adaptive replanning incorporates:

- Reduced available study time.
- Completed academic activities.
- Updated mastery estimates.
- Recovered study materials.
- Verified syllabus information.
- Additional remediation requirements.

The system preserves completed learning records and generates a revised plan using the remaining workload.

Browser-based replanning supports preview and explicit application of a new plan version.

Previously imported assessment identifiers are tracked to reduce duplicate remediation imports.

## 8. Frontend Architecture

The frontend uses Next.js, React and Tailwind CSS.

The application contains six primary workspaces.

| Workspace | Function |
|---|---|
| Overview | Examination requirements and preparation summary |
| Materials | Document upload, inspection and analysis preparation |
| Study Plan | Chapter ranking, scheduling and adaptive replanning |
| AI Tutor | Eve-powered contextual academic assistance |
| Practice | Objective questions and assessment |
| Progress | Mastery history, completed work and recommendations |

Student onboarding captures examination details and preparation constraints.

## 9. Persistence Architecture

ExamPilot uses separate persistence mechanisms.

### Browser Workspace

- IndexedDB for uploaded documents and inspection records.
- localStorage for student profiles, chapter collections, study plans and assessment history.
- sessionStorage for pending academic analysis handoffs.

### Agent Workspace

- Eve session-scoped evidence state.
- Eve session-scoped document registry.
- Eve session-scoped progress state.

Academic context synchronization explicitly transfers selected browser workspace information into the AI Tutor conversation.

Browser persistence and agent persistence are not automatically equivalent.

## 10. Security and Reliability

The implementation includes:

- Zod-based schema validation.
- File size restrictions.
- Image pixel restrictions.
- Attachment path validation.
- Document fingerprinting.
- Evidence provenance checks.
- Duplicate detection.
- Session isolation.
- Local production authentication.
- Environment-based credential configuration.
- Explicit submission of selected academic materials.

The prototype is intended for local demonstration and development. Public multi-user deployment would require additional authentication, authorization, privacy controls and security review.

## 11. Testing Strategy

The automated regression suite contains 347 passing tests.

Major test categories include:

- Marks calculations.
- Available time calculations.
- Chapter ranking.
- Scheduling constraints.
- Evidence integrity.
- Conflict resolution.
- Document registration.
- PDF ingestion.
- Image inspection.
- Historical examination analysis.
- Syllabus mapping.
- Objective assessment.
- Mastery evaluation.
- Progress tracking.
- Adaptive replanning.

Both core and frontend TypeScript checks have passed.

Both Eve and Next.js production builds have passed.

## 12. Architectural Trade-offs

### Deterministic Computation

Critical calculations are separated from language-model reasoning to improve reproducibility and testability.

### Local-First Storage

Browser storage reduces infrastructure requirements but does not provide automatic cross-device synchronization.

### Free AI Infrastructure

Free-model access reduces demonstration costs but introduces availability and rate-limit constraints.

### Curated Practice

The initial question bank provides predictable objective assessment but currently has limited subject coverage.

### Explicit Context Synchronization

Separating browser and agent state provides clearer control over shared information but introduces synchronization requirements.

## 13. Known Limitations

- Complete frontend attachment-to-agent analysis remains an end-to-end verification item.
- Production runtime smoke testing remains pending.
- Agent persistence across server restarts has not been fully verified.
- Historical examination evidence cannot predict future questions reliably.
- Image quality measurements cannot establish handwriting readability.
- Practice coverage is limited to 32 curated Control Systems questions.
- Browser data is local and is not an authenticated academic record.
- Mastery scores are estimates rather than certified academic outcomes.
- The prototype does not guarantee examination success.

## 14. Future Extensions

Potential future developments include:

- Broader subject-specific question banks.
- More comprehensive scanned-document extraction.
- Cross-device academic state synchronization.
- Authenticated multi-user workspaces.
- Stronger source verification.
- Improved assessment generation and validation.
- More comprehensive production observability.

These are proposed extensions, not currently implemented capabilities.
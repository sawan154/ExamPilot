# ExamPilot

**What should I study next, and how much time can I actually use?**

ExamPilot turns exam requirements, available hours and practice results into a study plan. When a student loses time or struggles with a topic, the planner revises the remaining sessions while preserving completed work.

[**Open ExamPilot**](https://exam-pilot-mauve.vercel.app/) · [Try the demo](https://exam-pilot-mauve.vercel.app/onboarding?mode=demo) · [Demo walkthrough](docs/DEMO.md) · [Original hackathon release](https://github.com/sawan154/ExamPilot/releases/tag/v1.0.0)

Built for **Problem Statement 31 — The Night Before the Exam**.

## Try it in three minutes

1. Choose **Try demo** to load a fictional Control Systems exam. The demo uses a fixed clock.
2. Review the marks and time budget. With 18 internal marks, the student needs **22/70** to pass at 40 overall and **42/70** to reach 60. This assumes no separate external minimum.
3. Open **Study Plan** and rank the chapters. See how a missing set of notes changes the plan and why an unverified chapter needs confirmation.
4. Complete a **Root locus** assessment in **Practice**. Compare the effect of independent answers, hints and revealed solutions.
5. Return to adaptive replanning and review the proposed changes before saving a new timetable.

### Where did the time go?

| Demo calculation | Time |
|---|---:|
| Time before the exam | 60 h 20 min |
| Protected sleep | −21 h |
| Lab and personal commitments | −6 h |
| Reserved buffer | −8 h |
| **Available study time** | **25 h 20 min** |

<details>
<summary>Screenshot · Control Systems dashboard from the original demo</summary>

![Original ExamPilot overview showing the sample student's marks, study budget and time allocation](docs/screenshots/control-systems.webp)

The current homepage lets visitors choose between a personal profile and the demo.

</details>

## How it works

| Feature | What the student gets |
|---|---|
| Material inspection | Extracted PDF text, image previews and possible blur warnings. Sharpness alone cannot establish readability. |
| Evidence review | Syllabus topics, past-paper observations and conflicting claims with their sources and limitations. |
| Study planning | Ranked chapters, protected commitments, revision sessions and explicit unscheduled work. |
| Practice | 32 curated Control Systems questions across Bode plots, Nyquist criterion, Root locus and State-space analysis. |
| Adaptive replanning | Updated priorities using remaining time, completed learning and new assessment evidence. |
| AI Tutor | Conversations with optional academic context sharing and account-specific links to recent sessions. |

## Architecture

```mermaid
flowchart TD
    UI["Next.js dashboard"] --> API["TypeScript planning and grading APIs"]
    API --> Redis["Upstash Redis · assessment sessions"]
    UI --> Cloud["Supabase · Auth, Postgres and Storage"]
    UI --> Eve["Eve tutor"]
    Eve --> Model["OpenRouter"]
    Eve --> Tools["Academic tools"]
    Eve --> Auditor["Material Auditor"]
    Auditor --> Model
    Eve --> Redis
```

**Deterministic engines** calculate marks, available time, chapter rankings, timetables and objective grades. These calculations do not consume model credits.

**The Eve agent** uses academic tools and delegates substantial document reviews to the Material Auditor. The specialist returns structured findings for validation. Proposed evidence requires review before persistence. A class message or a topic's absence from past papers cannot establish an exam exclusion.

**Storage and identity** use Supabase Auth for email and optional Google sign-in. Postgres row-level security scopes cloud records to their owners. Private Storage holds uploaded files. Supabase stores tutor session links while Eve manages conversations. Redis supports assessment sessions and tutor rate limits. Guest data can remain in browser storage, so use synthetic data on shared devices.

See the [original architecture notes](docs/ARCHITECTURE.md) for engine details. Their local storage description predates the cloud additions.

## Run locally

Use **Node.js 24.x**, npm, Git and a development Supabase project. The commands below use PowerShell.

```powershell
git clone https://github.com/sawan154/ExamPilot.git
Set-Location ExamPilot
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Apply the SQL files in [supabase/migrations](supabase/migrations) in timestamp order to a fresh development project. Configure email authentication and optionally Google. Allow the local redirect URL `http://127.0.0.1:3000/auth/callback`.

Edit the repository-root `.env.local` and keep it out of Git.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser-safe publishable key |
| `NEXT_PUBLIC_ENABLE_GOOGLE` | Set to `true` after configuring the provider |
| `UPSTASH_REDIS_REST_URL` | Redis REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | Server-side Redis credential |
| `OPENROUTER_API_KEY` | Server-side model access |
| `EXAM_PILOT_APP_ORIGIN` | Exact origin, locally `http://127.0.0.1:3000`, without a trailing slash |

Never put a Supabase service-role key in a public variable. The current Tutor uses Supabase sessions. The legacy local token in the template does not replace sign-in.

Start the web app with the repository-root environment loaded before Next.js starts.

```powershell
node -e "process.loadEnvFile('.env.local'); require('node:child_process').spawnSync(process.execPath, ['node_modules/next/dist/bin/next','dev','apps/web','--hostname','127.0.0.1','--port','3000'], {stdio:'inherit'})"
```

Open [the local workspace](http://127.0.0.1:3000).

## Verification

```powershell
npm run typecheck
npm run typecheck:web
npm test
node scripts/test-tutor-auth.mjs
```

The recorded development run passed **347 tests**. The separate tutor script simulates authentication and rate limits. For live verification, use two test accounts and confirm that neither can open the other's documents or conversations. Run the [SQL policy checks](supabase/tests) with the test data specified in each file.

## Deploy on Vercel

| Project setting | Value |
|---|---|
| Root directory | Repository root |
| Framework | Next.js |
| Node.js | 24.x |
| Build command | `npm run build:web` |
| Output directory | `apps/web/.next` |

Set the seven variables above in Production. Use your HTTPS origin for `EXAM_PILOT_APP_ORIGIN` and the Supabase Site URL. Allow that origin followed by `/auth/callback` in Supabase.

The Next.js configuration uses `eve/next` to deploy the agent alongside the web app. Keep Sharp in the root agent's `build.externalDependencies` so the hosted build includes its native runtime.

After deployment, check `/eve/v1/health` for `ok: true` and `status: ready`. Test a signed-in tutor conversation and image upload separately.

## Scope

The practice bank covers four curated chapters. The demo syllabus and historical reports are synthetic. Live tutoring depends on model availability. Verify official exam rules and uncertain syllabus claims with the institution.

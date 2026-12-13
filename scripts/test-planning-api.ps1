$ErrorActionPreference = "Stop"

$baseUrl = "http://127.0.0.1:3000"
$script:passed = 0

function Assert-Check {
    param(
        [bool]$Condition,
        [string]$Name
    )

    if (-not $Condition) {
        throw "[FAIL] $Name"
    }

    $script:passed++
    Write-Host "[PASS] $Name" -ForegroundColor Green
}

function Invoke-PlanningApi {
    param(
        [string]$Endpoint,
        $Body
    )

    return Invoke-RestMethod `
        -Uri "$baseUrl/api/planning/$Endpoint" `
        -Method Post `
        -ContentType "application/json" `
        -Body ($Body | ConvertTo-Json -Depth 30)
}

# ==========================================
# TEST DATA
# ==========================================

$chapters = @(
    @{
        chapterId = "bode"
        title = "Bode plots"
        syllabusStatus = "confirmed"
        mastery = 0.25

        pastPaperEvidence = @{
            papersReviewed = 2
            appearances = 2
            observedMarks = @(10, 10)
            sources = @(
                "2022 student report",
                "2023 student report"
            )
        }

        dependencyImportance = 0.8
        evidenceConfidence = 0.7
        materialStatus = "complete"
        estimatedStudyMinutes = 180
        evidenceNotes = @("Student-reported evidence")
    },

    @{
        chapterId = "nyquist"
        title = "Nyquist criterion"
        syllabusStatus = "confirmed"
        mastery = 0
        pastPaperEvidence = $null
        dependencyImportance = 0.8
        evidenceConfidence = 0.8
        materialStatus = "partial"
        estimatedStudyMinutes = 180
        evidenceNotes = @("No prior knowledge")
    },

    @{
        chapterId = "root-locus"
        title = "Root locus"
        syllabusStatus = "confirmed"
        mastery = 0.5
        pastPaperEvidence = $null
        dependencyImportance = 0.8
        evidenceConfidence = 0.7
        materialStatus = "partial"
        estimatedStudyMinutes = 180
        evidenceNotes = @("Independent practice required")
    },

    @{
        chapterId = "chapter-4"
        title = "Chapter 4"
        syllabusStatus = "confirmed"
        mastery = $null
        pastPaperEvidence = $null
        dependencyImportance = $null
        evidenceConfidence = 0.5
        materialStatus = "missing"
        estimatedStudyMinutes = 120
        evidenceNotes = @("Notes unavailable")
    },

    @{
        chapterId = "state-space"
        title = "State-space analysis"
        syllabusStatus = "confirmed"
        mastery = $null

        pastPaperEvidence = @{
            papersReviewed = 2
            appearances = 0
            observedMarks = @()
            sources = @(
                "2022 student report",
                "2023 student report"
            )
        }

        dependencyImportance = 0.5
        evidenceConfidence = 0.6
        materialStatus = "partial"
        estimatedStudyMinutes = 120
        evidenceNotes = @("Historical absence is not exclusion")
    },

    @{
        chapterId = "chapter-13"
        title = "Chapter 13"
        syllabusStatus = "unverified"
        mastery = $null
        pastPaperEvidence = $null
        dependencyImportance = $null
        evidenceConfidence = 0.2
        materialStatus = "unknown"
        estimatedStudyMinutes = $null
        evidenceNotes = @("Conflicting class messages")
    }
)

$freeWindows = @(
    @{
        start = "2026-12-14T21:40:00+05:30"
        end = "2026-12-14T23:00:00+05:30"
    },
    @{
        start = "2026-12-15T06:00:00+05:30"
        end = "2026-12-15T14:00:00+05:30"
    },
    @{
        start = "2026-12-15T18:00:00+05:30"
        end = "2026-12-15T23:00:00+05:30"
    },
    @{
        start = "2026-12-16T06:00:00+05:30"
        end = "2026-12-16T19:00:00+05:30"
    },
    @{
        start = "2026-12-16T21:00:00+05:30"
        end = "2026-12-16T23:00:00+05:30"
    },
    @{
        start = "2026-12-17T06:00:00+05:30"
        end = "2026-12-17T10:00:00+05:30"
    }
)

# ==========================================
# TEST 1: CHAPTER RANKING
# ==========================================

Write-Host "`nTEST 1: CHAPTER RANKING" `
    -ForegroundColor Cyan

$rankResult = Invoke-PlanningApi "rank" @{
    chapters = $chapters
    availableStudyMinutes = 1520
}

Assert-Check ($rankResult.ok -eq $true) `
    "Ranking request successful"

Assert-Check ($rankResult.ranking.totalChapters -eq 6) `
    "All six chapters ranked"

Assert-Check ($rankResult.metadata.aiUsed -eq $false) `
    "Ranking uses no AI"

$unverified = $rankResult.ranking.rankedChapters |
    Where-Object { $_.chapterId -eq "chapter-13" }

Assert-Check ($unverified.priorityBand -eq "verify_first") `
    "Unverified chapter requires verification"

$rankResult.ranking.rankedChapters |
    Select-Object rank, title, priorityScore, priorityBand |
    Format-Table -AutoSize

# ==========================================
# TEST 2: TIMETABLE GENERATION
# ==========================================

Write-Host "`nTEST 2: TIMETABLE GENERATION" `
    -ForegroundColor Cyan

$plannerChapters = @(
    $rankResult.ranking.rankedChapters |
    ForEach-Object {
        @{
            chapterId = $_.chapterId
            title = $_.title
            priorityScore = $_.priorityScore
            syllabusStatus = $_.syllabusStatus
            materialStatus = $_.materialStatus
            mastery = $_.mastery
            estimatedStudyMinutes = $_.estimatedStudyMinutes
        }
    }
)

$planResult = Invoke-PlanningApi "generate" @{
    freeWindows = $freeWindows
    availableStudyMinutes = 1520
    reservedBufferMinutes = 480
    chapters = $plannerChapters
    sessionMinutes = 50
    breakMinutes = 10
    revisionFraction = 0.15
    defaultChapterMinutes = 90
}

$plan = $planResult.plan

Assert-Check ($planResult.ok -eq $true) `
    "Timetable generation successful"

Assert-Check ($plan.sessions.Count -gt 0) `
    "Study sessions generated"

Assert-Check ($plan.summary.availableStudyMinutes -eq 1520) `
    "Study budget preserved"

Assert-Check ($plan.summary.scheduledStudyMinutes -le 1520) `
    "Study budget not exceeded"

Assert-Check ($plan.summary.scheduledBufferMinutes -le 480) `
    "Buffer budget not exceeded"

Assert-Check ($plan.summary.totalWindowMinutes -eq 2000) `
    "Free window duration correct"

Assert-Check ($planResult.metadata.aiUsed -eq $false) `
    "Timetable uses no AI"

$recovery = @(
    $plan.sessions |
    Where-Object {
        $_.chapterId -eq "chapter-4" -and
        $_.kind -eq "material_recovery"
    }
)

Assert-Check ($recovery.Count -gt 0) `
    "Missing notes recovery scheduled"

$verification = @(
    $plan.sessions |
    Where-Object {
        $_.chapterId -eq "chapter-13" -and
        $_.kind -eq "syllabus_verification"
    }
)

Assert-Check ($verification.Count -gt 0) `
    "Syllabus verification scheduled"

$unsafeSessions = @(
    $plan.sessions |
    Where-Object {
        $_.chapterId -eq "chapter-13" -and
        $_.kind -in @("study", "practice")
    }
)

Assert-Check ($unsafeSessions.Count -eq 0) `
    "Unverified chapter not directly studied"

# Check every session against permitted windows.

$allInsideWindows = $true

foreach ($session in $plan.sessions) {
    $start = [DateTimeOffset]::Parse($session.start)
    $end = [DateTimeOffset]::Parse($session.end)

    $inside = $false

    foreach ($window in $freeWindows) {
        $windowStart = [DateTimeOffset]::Parse($window.start)
        $windowEnd = [DateTimeOffset]::Parse($window.end)

        if (
            $start -ge $windowStart -and
            $end -le $windowEnd -and
            $end -gt $start
        ) {
            $inside = $true
            break
        }
    }

    if (-not $inside) {
        $allInsideWindows = $false
        break
    }
}

Assert-Check $allInsideWindows `
    "All sessions respect protected commitments"

$orderedSessions = @(
    $plan.sessions |
    Sort-Object {
        [DateTimeOffset]::Parse($_.start)
    }
)

$noOverlap = $true

for ($i = 1; $i -lt $orderedSessions.Count; $i++) {
    $previousEnd = [DateTimeOffset]::Parse(
        $orderedSessions[$i - 1].end
    )

    $currentStart = [DateTimeOffset]::Parse(
        $orderedSessions[$i].start
    )

    if ($currentStart -lt $previousEnd) {
        $noOverlap = $false
        break
    }
}

Assert-Check $noOverlap `
    "No overlapping study sessions"

Write-Host "`nOriginal plan summary:" `
    -ForegroundColor Cyan

$plan.summary | ConvertTo-Json -Depth 10

# ==========================================
# TEST 3: ADAPTIVE REPLANNING
# ==========================================

Write-Host "`nTEST 3: ADAPTIVE REPLANNING" `
    -ForegroundColor Cyan

# Simulate replanning on Tuesday at 09:00.
# Monday's 80-minute window has elapsed.
# Tuesday's morning window has lost 180 minutes.
# Total remaining free time: 1740 minutes.
# Preserve the 480-minute buffer.
# Remaining study budget: 1260 minutes.

$remainingWindows = @(
    @{
        start = "2026-12-15T09:00:00+05:30"
        end = "2026-12-15T14:00:00+05:30"
    }
)

$remainingWindows += $freeWindows[2..5]

$replanResult = Invoke-PlanningApi "replan" @{
    reason = "Time elapsed, missing notes recovered, and weak Root locus assessment"

    previousAvailableStudyMinutes = 1520
    remainingAvailableStudyMinutes = 1260
    reservedBufferMinutes = 480

    freeWindows = $remainingWindows
    chapters = $chapters

    progress = @(
        @{
            chapterId = "root-locus"
            completedLearningMinutes = 60
            completedPreparationMinutes = 0
        }
    )

    updates = @(
        @{
            chapterId = "root-locus"
            updatedMastery = 0.35
            additionalPracticeMinutes = 45
            reason = "Weak independent assessment"
        },

        @{
            chapterId = "chapter-4"
            materialStatus = "complete"
            reason = "Missing notes recovered"
        }
    )

    sessionMinutes = 50
    breakMinutes = 10
    revisionFraction = 0.15
    defaultChapterMinutes = 90
}

$replan = $replanResult.replan

Assert-Check ($replanResult.ok -eq $true) `
    "Adaptive replanning successful"

Assert-Check ($replan.studyBudgetChangeMinutes -eq -260) `
    "Reduced study budget calculated correctly"

Assert-Check ($replan.totalCompletedLearningMinutes -eq 60) `
    "Completed learning preserved"

$rootProgress = $replan.progressSummary |
    Where-Object { $_.chapterId -eq "root-locus" }

Assert-Check ($rootProgress.remainingLearningMinutes -eq 165) `
    "Remaining learning includes additional practice"

$rootUpdated = $replan.updatedChapters |
    Where-Object { $_.chapterId -eq "root-locus" }

Assert-Check ($rootUpdated.mastery -eq 0.35) `
    "Updated mastery applied"

$recoveredChapter = $replan.updatedChapters |
    Where-Object { $_.chapterId -eq "chapter-4" }

Assert-Check ($recoveredChapter.materialStatus -eq "complete") `
    "Recovered notes status applied"

Assert-Check ($null -ne $replan.revisedPlan) `
    "Revised timetable generated"

Assert-Check (
    $replan.revisedPlan.summary.scheduledStudyMinutes -le 1260
) "Revised study budget respected"

Assert-Check (
    $replan.revisedPlan.summary.totalWindowMinutes -eq 1740
) "Remaining free windows calculated correctly"

Assert-Check ($replanResult.metadata.aiUsed -eq $false) `
    "Adaptive replanning uses no AI"

Assert-Check (
    $replanResult.metadata.progressSource -eq "explicit-input"
) "Progress source correctly disclosed"

Write-Host "`nRevised plan summary:" `
    -ForegroundColor Cyan

$replan.revisedPlan.summary |
    ConvertTo-Json -Depth 10

Write-Host "`nProgress summary:" `
    -ForegroundColor Cyan

$replan.progressSummary |
    Select-Object `
        title,
        completedLearningMinutes,
        additionalPracticeMinutes,
        remainingLearningMinutes |
    Format-Table -AutoSize

# ==========================================
# TEST 4: INVALID INPUT
# ==========================================

Write-Host "`nTEST 4: INVALID INPUT" `
    -ForegroundColor Cyan

$rejected = $false

try {
    $null = Invoke-PlanningApi "rank" @{
        chapters = @()
        availableStudyMinutes = -100
    }
}
catch {
    if (
        $_.Exception.Response -and
        [int]$_.Exception.Response.StatusCode -eq 400
    ) {
        $rejected = $true
    }
}

Assert-Check $rejected `
    "Invalid ranking input rejected with HTTP 400"

# ==========================================
# FINAL RESULT
# ==========================================

Write-Host "`n$script:passed PLANNING API CHECKS PASSED" `
    -ForegroundColor Green
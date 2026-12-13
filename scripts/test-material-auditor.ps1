param(
    [string]$BaseUrl = "http://127.0.0.1:2000"
)

$ErrorActionPreference = "Stop"

[Console]::OutputEncoding =
    [System.Text.Encoding]::UTF8

$OutputEncoding =
    [System.Text.Encoding]::UTF8

$root = Split-Path -Parent $PSScriptRoot

. (Join-Path $PSScriptRoot "auth-helper.ps1")

$token = Get-ExamPilotToken

$headers = @{
    Authorization = "Bearer $token"
}

$health = Invoke-RestMethod `
    -Uri "$BaseUrl/eve/v1/health" `
    -Headers $headers

if (-not $health.ok) {
    throw "ExamPilot health check failed."
}

$prompt = @'
This is a controlled synthetic integration test.

Use the audit_materials workflow exactly once to
delegate the following academic audit to the
Material Auditor specialist.

Exam context: Control Systems

Supplied academic information:

Source A: Synthetic syllabus excerpt
Unit 1: Transfer functions and mathematical modelling.
Unit 2: Time response and steady-state error.
Unit 3: Root locus and stability.
Unit 4: Bode plots and Nyquist criterion.
Unit 5: State-space analysis.

This is a text fixture, not an uploaded document.
No document identifier or page number is available.
Do not mark it as an authenticated official syllabus.

Source B: Student inventory
Chapter 4 notes are missing.
Root locus notes are partial.
The student has no knowledge of Nyquist criterion.
State-space notes are available, but mastery is unknown.

Source C: Student historical examination report
Bode plots appeared for 10 marks in 2022.
Bode plots appeared for 10 marks in 2023.
The student reports that state-space was absent
from both papers, but the actual papers are unavailable.

Source D: Class message
Chapter 13 is supposedly excluded.

Source E: Student statement
The student believes Chapter 13 is included.

Ask the specialist to identify syllabus topics,
student topics, historical observations, material
gaps, competing claims and evidence proposals.

Preserve source references.

Do not invent document IDs, page numbers or
historical question numbers.

Historical question references are unknown.
If the schema requires a reference, explicitly use
"Unknown question number".

After the workflow returns:

1. Report whether specialist delegation completed.
2. Summarize the structured findings.
3. Explain the Chapter 13 uncertainty.
4. Explain why state-space cannot safely be excluded.
5. Identify the missing and partial materials.
6. Report whether evidence was persisted.

Do not persist evidence during this test.
Do not generate a timetable.
Do not invoke the specialist more than once.
'@

$body = @{
    message = $prompt
} | ConvertTo-Json -Depth 10

Write-Host "Starting Material Auditor test..."

$session = Invoke-RestMethod `
    -Uri "$BaseUrl/eve/v1/session" `
    -Method Post `
    -Headers $headers `
    -ContentType "application/json" `
    -Body $body

if (-not $session.ok -or -not $session.sessionId) {
    throw "Session creation failed."
}

$sessionId = $session.sessionId

Write-Host "Session ID: $sessionId"

$logsDir = Join-Path $root "logs"

New-Item `
    -ItemType Directory `
    -Force `
    -Path $logsDir | Out-Null

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"

$logPath = Join-Path `
    $logsDir `
    "material-auditor-$timestamp.ndjson"

$streamUrl =
    "$BaseUrl/eve/v1/session/$sessionId/stream"

Write-Host "Waiting for parent and specialist..."
Write-Host "Log: $logPath"

& curl.exe `
    --fail `
    --no-buffer `
    --silent `
    --show-error `
    -H "Authorization: Bearer $token" `
    --output $logPath `
    $streamUrl

if ($LASTEXITCODE -ne 0) {
    throw "Stream retrieval failed."
}

Write-Host ""
Write-Host "Integration stream saved."
Write-Host "Session ID: $sessionId"
Write-Host "Log file: $logPath"

Get-Content $logPath |
    Select-String `
        -Pattern 'child.opened|call.requested|call.settled|turn.settled'
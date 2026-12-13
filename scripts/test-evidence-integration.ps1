
param(
    [string]$BaseUrl = "http://127.0.0.1:2000"
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "auth-helper.ps1")

$token = Get-ExamPilotToken

$headers = @{
    Authorization = "Bearer $token"
}

[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$BaseUrl = $BaseUrl.TrimEnd("/")
$projectRoot = Split-Path -Parent $PSScriptRoot

$logDirectory = Join-Path $projectRoot "logs"

New-Item -ItemType Directory `
    -Force `
    -Path $logDirectory | Out-Null

Write-Host ""
Write-Host "=== ExamPilot Evidence Integration Test ==="
Write-Host ""

$health = Invoke-RestMethod `
    -Uri "$BaseUrl/eve/v1/health" `
    -Method Get

if (-not $health.ok) {
    throw "Eve server is not ready."
}

Write-Host "Server status: ready"

$prompt = @"
This is a controlled synthetic evidence integration test.
All claims below are fictional test data.

Record exactly five evidence records using record_evidence.

Record 1:
Category: syllabus_membership
Subject: Chapter 13
Predicate: included_in_syllabus
Value: false (boolean)
Context: Control Systems 2026
Source type: class_message
Source name: Class WhatsApp group
Source reference: Synthetic message 1
Extraction method: student_report
Confidence: 0.3
Verification status: unverified

Record 2:
Category: syllabus_membership
Subject: Chapter 13
Predicate: included_in_syllabus
Value: true (boolean)
Context: Control Systems 2026
Source type: student_self_report
Source name: Student report about syllabus
Source reference: Synthetic student statement 1
Extraction method: student_report
Confidence: 0.6
Verification status: provisional

Record 3:
Category: exam_marks
Subject: Bode plots
Predicate: observed_marks
Value: 10 (number)
Context: Control Systems 2022
Source type: student_self_report
Source name: Student report about 2022 paper
Source reference: Synthetic past-paper report 2022
Extraction method: student_report
Confidence: 0.7
Verification status: provisional

Record 4:
Category: exam_marks
Subject: Bode plots
Predicate: observed_marks
Value: 10 (number)
Context: Control Systems 2023
Source type: student_self_report
Source name: Student report about 2023 paper
Source reference: Synthetic past-paper report 2023
Extraction method: student_report
Confidence: 0.7
Verification status: provisional

Record 5:
Category: material_availability
Subject: Chapter 4
Predicate: notes_available
Value: false (boolean)
Context: Control Systems 2026
Source type: student_self_report
Source name: Student material inventory
Source reference: Synthetic inventory statement 1
Extraction method: student_report
Confidence: 0.9
Verification status: provisional

Use empty notes arrays.

After recording these five records:

1. Call summarize_evidence.
2. Report exact record and conflict counts.
3. Report the verification status distribution.
4. Explain the Chapter 13 conflict.
5. Do not mark any evidence as verified.
6. Do not claim the original syllabus or papers
   were inspected.
7. Do not generate a study plan yet.
"@

$body = @{
    message = $prompt
} | ConvertTo-Json -Depth 10 -Compress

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

$sessionPath = Join-Path `
    $logDirectory `
    "evidence-session-id.txt"

Set-Content `
    -LiteralPath $sessionPath `
    -Value $sessionId `
    -Encoding ascii

Write-Host "Session ID: $sessionId"
Write-Host "Session ID saved for follow-up tests."
Write-Host ""
$projectRoot = Split-Path -Parent $PSScriptRoot
$logDirectory = Join-Path $projectRoot "logs"

New-Item -ItemType Directory `
    -Path $logDirectory `
    -Force | Out-Null

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"

$logPath = Join-Path $logDirectory "evidence-integration-$timestamp.ndjson"

$streamUrl = "$BaseUrl/eve/v1/session/$sessionId/stream"

Write-Host "Streaming first evidence test..."
Write-Host "Log file: $logPath"

curl.exe --no-buffer --silent --show-error `
    -H "Authorization: Bearer $token" `
    $streamUrl | Tee-Object -FilePath $logPath
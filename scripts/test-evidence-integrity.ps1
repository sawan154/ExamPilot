param(
    [string]$BaseUrl = "http://127.0.0.1:2000"
)

$ErrorActionPreference = "Stop"

[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

. (Join-Path $PSScriptRoot "auth-helper.ps1")

$token = Get-ExamPilotToken

$headers = @{
    Authorization = "Bearer $token"
}

$BaseUrl = $BaseUrl.TrimEnd("/")

$projectRoot = Split-Path -Parent $PSScriptRoot
$logDirectory = Join-Path $projectRoot "logs"

$sessionPath = Join-Path $logDirectory "evidence-session-id.txt"

$sessionId = (
    Get-Content -LiteralPath $sessionPath -Raw
).Trim()

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"

Write-Host ""
Write-Host "=== ExamPilot Evidence Integrity Test ==="
Write-Host ""

$health = Invoke-RestMethod `
    -Uri "$BaseUrl/eve/v1/health" `
    -Method Get

if (-not $health.ok) {
    throw "Server is not ready."
}

Write-Host "Server ready."
Write-Host "Original session: $sessionId"

# Test 1: Duplicate prevention

$duplicatePrompt = @"
This is a controlled duplicate evidence test.

Call record_evidence with exactly this existing record:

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
Notes: empty array

Omit documentId, pageNumber and imageRegion.

Then call summarize_evidence.

Report the actual addedCount, duplicateCount,
totalRecords and conflictCount from the tools.

Do not create any other evidence.
"@

$duplicateBody = @{
    message = $duplicatePrompt
} | ConvertTo-Json -Depth 10 -Compress

$sessionUrl = "$BaseUrl/eve/v1/session/$sessionId"

$duplicateResponse = Invoke-RestMethod `
    -Uri $sessionUrl `
    -Method Post `
    -Headers $headers `
    -ContentType "application/json" `
    -Body $duplicateBody

if (-not $duplicateResponse.ok) {
    throw "Duplicate test submission failed."
}

Write-Host ""
Write-Host "Duplicate test submitted."

$duplicateLog = Join-Path $logDirectory `
    "evidence-duplicate-$timestamp.ndjson"

# Test 2: Session isolation

$isolationPrompt = @"
This is a fresh-session isolation test.

Do not create or modify evidence.

Call summarize_evidence.
Call query_evidence for Chapter 13.

Report the actual totalRecords, conflictCount
and totalMatches returned by the tools.

Do not infer values from conversational memory.
"@

$isolationBody = @{
    message = $isolationPrompt
} | ConvertTo-Json -Depth 10 -Compress

$newSession = Invoke-RestMethod `
    -Uri "$BaseUrl/eve/v1/session" `
    -Method Post `
    -Headers $headers `
    -ContentType "application/json" `
    -Body $isolationBody

if (-not $newSession.ok -or -not $newSession.sessionId) {
    throw "Isolation test session creation failed."
}

$newSessionId = $newSession.sessionId

if ($newSessionId -eq $sessionId) {
    throw "Expected a different session ID."
}

Write-Host ""
Write-Host "Isolation test submitted."
Write-Host "New session: $newSessionId"

$isolationLog = Join-Path $logDirectory `
    "evidence-isolation-$timestamp.ndjson"

Write-Host ""
Write-Host "Waiting 45 seconds for both agent turns..."

Start-Sleep -Seconds 45

$duplicateStream = "$sessionUrl/stream?follow=false"

$isolationStream = "$BaseUrl/eve/v1/session/$newSessionId/stream?follow=false"

curl.exe --fail --silent --show-error `
    -H "Authorization: Bearer $token" `
    --output $duplicateLog `
    $duplicateStream

if ($LASTEXITCODE -ne 0) {
    throw "Failed to retrieve duplicate test log."
}

curl.exe --fail --silent --show-error `
    -H "Authorization: Bearer $token" `
    --output $isolationLog `
    $isolationStream

if ($LASTEXITCODE -ne 0) {
    throw "Failed to retrieve isolation test log."
}

Write-Host ""
Write-Host "=== Logs saved ==="
Write-Host $duplicateLog
Write-Host $isolationLog

Write-Host ""
Write-Host "Original session ID preserved."
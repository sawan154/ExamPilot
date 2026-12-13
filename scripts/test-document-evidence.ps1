param(
    [string]$BaseUrl = "http://127.0.0.1:2000"
)

$ErrorActionPreference = "Stop"

. (Join-Path $PSScriptRoot "auth-helper.ps1")

$token = Get-ExamPilotToken

$headers = @{
    Authorization = "Bearer $token"
}

$BaseUrl = $BaseUrl.TrimEnd("/")
$projectRoot = Split-Path -Parent $PSScriptRoot

$logDirectory = Join-Path $projectRoot "logs"

New-Item -ItemType Directory -Force `
    -Path $logDirectory | Out-Null

$health = Invoke-RestMethod `
    -Uri "$BaseUrl/eve/v1/health" `
    -Method Get

if (-not $health.ok) {
    throw "Server is not ready."
}

Write-Host "Server ready."

$pdfPath = Join-Path $projectRoot `
    "fixtures/documents/control-systems-syllabus.pdf"

if (-not (Test-Path -LiteralPath $pdfPath)) {
    throw "PDF fixture not found."
}

$bytes = [System.IO.File]::ReadAllBytes($pdfPath)
$base64 = [Convert]::ToBase64String($bytes)

$prompt = @"
This is a controlled document registry integration test.

The attached PDF is a synthetic academic document,
not an authentic university syllabus.

Perform these operations in order:

1. Call ingest_pdf using the exact attachment path.
   Set startPage to 1 and pageCount to 2.

2. Use the actual document ID returned by ingestion.

3. Call record_evidence with exactly one record:

   Category: academic_content
   Subject: Mathematical modelling
   Predicate: appears_in_document
   Value: true (boolean)
   Context: Synthetic Control Systems syllabus

   Source type: teacher_material
   Source name: control-systems-syllabus.pdf
   Source reference: actual page 1 source reference
   Document ID: actual ingestion document ID
   Page number: 1

   Extraction method: direct_text
   Confidence: 0.95
   Verification status: provisional
   Notes: empty array

   Only record this claim if supported by page 1.

4. Call summarize_evidence.

5. Call query_evidence for Mathematical modelling.

Report the actual document ID, returned pages,
addedCount, duplicateCount, totalRecords,
conflictCount and totalMatches.

Do not invent document metadata.
Do not record any additional evidence.
Do not generate a study plan.
"@

$body = @{
    message = @(
        @{
            type = "text"
            text = $prompt
        },
        @{
            type = "file"
            mediaType = "application/pdf"
            filename = "control-systems-syllabus.pdf"
            data = "data:application/pdf;base64,$base64"
        }
    )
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

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"

$logPath = Join-Path $logDirectory `
    "document-evidence-$timestamp.ndjson"

$sessionPath = Join-Path $logDirectory `
    "document-evidence-session-id.txt"

Set-Content -LiteralPath $sessionPath `
    -Value $sessionId -Encoding ASCII

$streamUrl = "$BaseUrl/eve/v1/session/$sessionId/stream"

Write-Host ""
Write-Host "Session ID: $sessionId"
Write-Host "Saving events to: $logPath"

curl.exe --fail --no-buffer --silent --show-error `
    -H "Authorization: Bearer $token" `
    --output $logPath `
    $streamUrl
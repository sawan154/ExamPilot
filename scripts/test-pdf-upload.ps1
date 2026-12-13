
param(
    [Parameter(Mandatory = $true)]
    [string]$BaseUrl
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "auth-helper.ps1")

$token = Get-ExamPilotToken

$headers = @{
    Authorization = "Bearer $token"
}

$BaseUrl = $BaseUrl.TrimEnd("/")

$projectRoot = Split-Path -Parent $PSScriptRoot

$pdfPath = Join-Path `
    $projectRoot `
    "fixtures/documents/control-systems-syllabus.pdf"

if (-not (Test-Path -LiteralPath $pdfPath)) {
    throw "Test PDF not found: $pdfPath"
}

Write-Host ""
Write-Host "=== ExamPilot PDF Integration Test ==="
Write-Host ""

# Step 1: Verify the server is reachable.

Write-Host "[1/5] Checking eve server health..."

$health = Invoke-RestMethod `
    -Uri "$BaseUrl/eve/v1/health" `
    -Method Get

$health | ConvertTo-Json -Depth 10

if (-not $health.ok) {
    throw "eve server is not ready."
}

# Step 2: Read the local PDF.

Write-Host ""
Write-Host "[2/5] Reading sample PDF..."

$pdfBytes = [System.IO.File]::ReadAllBytes(
    $pdfPath
)

$base64 = [Convert]::ToBase64String(
    $pdfBytes
)

Write-Host "Filename: control-systems-syllabus.pdf"
Write-Host "File size: $($pdfBytes.Length) bytes"

# Step 3: Prepare the academic test prompt.

$prompt = @"
This is a controlled PDF ingestion test.

The attached file is a synthetic Control Systems
syllabus created for software testing.

Use the ingest_pdf tool with the exact attachment
path supplied by eve.

Request startPage 1 and pageCount 5.

Do not answer from prior academic knowledge.

Report:

1. Filename.
2. Document ID.
3. Total pages.
4. Number of processed pages.
5. All five syllabus units with original page numbers.
6. Scanned pages, if any.
7. Pages requiring visual review.
8. Extraction limitations.

Do not describe this synthetic document as an
authentic university syllabus.

Keep your response concise.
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

# Step 4: Create a session and upload the PDF.

Write-Host ""
Write-Host "[3/5] Creating session and uploading PDF..."

$session = Invoke-RestMethod `
    -Uri "$BaseUrl/eve/v1/session" `
    -Method Post `
    -Headers $headers `
    -ContentType "application/json" `
    -Body $body

$session | ConvertTo-Json -Depth 10

if (-not $session.ok -or -not $session.sessionId) {
    throw "Session creation failed."
}

$sessionId = $session.sessionId

Write-Host ""
Write-Host "[4/5] Session created."
Write-Host "Session ID: $sessionId"

# Step 5: Stream the agent response.

Write-Host ""
Write-Host "[5/5] Streaming agent events..."
Write-Host "Press Ctrl+C after the turn has completed."
Write-Host ""

$streamUrl = `
    "$BaseUrl/eve/v1/session/$sessionId/stream"

$logDirectory = Join-Path $projectRoot "logs"

New-Item -ItemType Directory `
    -Force `
    -Path $logDirectory | Out-Null

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"

$logPath = Join-Path $logDirectory `
    "production-pdf-$timestamp.ndjson"

Write-Host "Session ID: $sessionId"
Write-Host "Saving events to: $logPath"

curl.exe --fail --no-buffer --silent --show-error `
    -H "Authorization: Bearer $token" `
    --output $logPath `
    $streamUrl

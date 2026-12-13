
param(
    [string]$BaseUrl = "http://127.0.0.1:2000"
)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "auth-helper.ps1")

$token = Get-ExamPilotToken

$headers = @{
    Authorization = "Bearer $token"
}
$BaseUrl = $BaseUrl.TrimEnd("/")
$projectRoot = Split-Path -Parent $PSScriptRoot

Write-Host ""
Write-Host "=== ExamPilot Vision Integration Test ==="
Write-Host ""

# Check server health.

$health = Invoke-RestMethod `
    -Uri "$BaseUrl/eve/v1/health" `
    -Method Get

if (-not $health.ok) {
    throw "eve server is not ready."
}

Write-Host "Server status: ready"

# Prepare the academic analysis prompt.

$prompt = @"
This is a controlled handwritten-note
vision integration test.

Two academic note photographs are attached.

Both photographs contain the same original
academic material, but their image quality
may differ.

Use inspect_note_image separately for each
attachment, using the exact attachment paths
provided by eve.

For each image, report:

1. Original filename.
2. Document ID.
3. Image dimensions.
4. Brightness, contrast and Laplacian variance.
5. Detected quality flags.
6. Academic topic, if identifiable.
7. Readability: readable, partially readable,
   unreadable or uncertain.
8. Clearly identifiable handwritten text.
9. Clearly identifiable mathematical equations.
10. Diagrams, if present.
11. Uncertain or unreadable regions.
12. Recommended action.

After inspecting both images, compare their
quality and actual readability.

Do not copy the transcription of one image
into the other image's audit.

Assess each image independently.

Do not reconstruct missing text from your
academic knowledge.

Do not invent equations or diagrams.

Do not classify an image as unreadable based
only on its numerical quality metrics.

If visual interpretation is unavailable,
explicitly report that limitation.

Keep the response structured and concise.
"@

$parts = @(
    @{
        type = "text"
        text = $prompt
    }
)

# Load both note photographs.

foreach ($fileName in @(
    "clear-notes.jpg",
    "blurred-notes.jpg"
)) {
    $filePath = Join-Path `
        $projectRoot `
        "fixtures/documents/$fileName"

    if (-not (Test-Path -LiteralPath $filePath)) {
        throw "Missing test image: $filePath"
    }

    $bytes = [System.IO.File]::ReadAllBytes(
        $filePath
    )

    $base64 = [Convert]::ToBase64String(
        $bytes
    )

    $parts += @{
        type = "file"
        mediaType = "image/jpeg"
        filename = $fileName
        data = "data:image/jpeg;base64,$base64"
    }

    Write-Host "Prepared: $fileName"
    Write-Host "Size: $($bytes.Length) bytes"
}

$body = @{
    message = $parts
} | ConvertTo-Json -Depth 10 -Compress

# Create the session.

Write-Host ""
Write-Host "Creating vision test session..."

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
Write-Host ""
Write-Host "Streaming vision test events..."
Write-Host "Press Ctrl+C after turn.settled."
Write-Host ""

# Save the raw events for debugging.

$logDirectory = Join-Path $projectRoot "logs"

New-Item `
    -ItemType Directory `
    -Force `
    -Path $logDirectory | Out-Null

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"

$logPath = Join-Path `
    $logDirectory `
    "vision-test-$timestamp.ndjson"

$streamUrl = `
    "$BaseUrl/eve/v1/session/$sessionId/stream"

Write-Host "Saving events to: $logPath"

curl.exe --fail --no-buffer --silent --show-error `
    -H "Authorization: Bearer $token" `
    --output $logPath `
    $streamUrl

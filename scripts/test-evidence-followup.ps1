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

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"

$logPath = Join-Path $logDirectory "evidence-followup-$timestamp.ndjson"

if (-not (Test-Path -LiteralPath $sessionPath)) {
    throw "Previous session ID not found."
}

$sessionId = (Get-Content -LiteralPath $sessionPath -Raw).Trim()

if (-not $sessionId) {
    throw "Session ID is empty."
}

Write-Host "Reusing session: $sessionId"

$prompt = @"
Continue the synthetic evidence integration test.

Do not create new evidence.

Call query_evidence for Chapter 13.
Call query_evidence for Bode plots.
Call query_evidence for Chapter 4.
Call summarize_evidence.

Use the retrieved tool results rather than
conversational memory.

Answer:
1. Should I skip Chapter 13?
2. Are Bode plots guaranteed to appear?
3. What should I do about Chapter 4?
4. How many evidence records are stored?
5. How many potential conflicts exist?
6. Which claims are verified?

Preserve all original evidence statuses.
Do not invent sources or modify evidence.
"@

$body = @{
    message = $prompt
} | ConvertTo-Json -Depth 10 -Compress

$sessionUrl = "$BaseUrl/eve/v1/session/$sessionId"

$response = Invoke-RestMethod `
    -Uri $sessionUrl `
    -Method Post `
    -Headers $headers `
    -ContentType "application/json" `
    -Body $body

$response | ConvertTo-Json -Depth 5

Write-Host "Streaming follow-up test..."

$streamUrl = "$sessionUrl/stream"

curl.exe --no-buffer --silent --show-error `
    -H "Authorization: Bearer $token" `
    $streamUrl | Tee-Object -FilePath $logPath
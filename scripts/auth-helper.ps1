function Get-ExamPilotToken {
    $projectRoot = Split-Path -Parent $PSScriptRoot
    $envPath = Join-Path $projectRoot ".env.local"

    if (-not (Test-Path -LiteralPath $envPath)) {
        throw ".env.local not found."
    }

    $tokenLine = Get-Content -LiteralPath $envPath |
        Where-Object {
            $_ -match "^EXAM_PILOT_AUTH_TOKEN="
        } |
        Select-Object -First 1

    if (-not $tokenLine) {
        throw "Authentication token not found."
    }

    $token = ($tokenLine -split "=", 2)[1].Trim()

    if ($token -notmatch "^[a-fA-F0-9]{64}$") {
        throw "Invalid authentication token format."
    }

    return $token
}
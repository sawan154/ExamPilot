$ErrorActionPreference = "Stop"

$url = "http://127.0.0.1:3000/api/materials/inspect"

$passed = 0

function Assert-Equal {
    param($Name, $Actual, $Expected)

    if ($Actual -ne $Expected) {
        throw "$Name failed. Expected $Expected; received $Actual"
    }

    $script:passed++
    Write-Host "[PASS] $Name" -ForegroundColor Green
}

function Assert-True {
    param($Name, [bool]$Condition)

    if (!$Condition) {
        throw "$Name failed."
    }

    $script:passed++
    Write-Host "[PASS] $Name" -ForegroundColor Green
}

function Inspect-Image {
    param([string]$Path)

    if (!(Test-Path $Path)) {
        throw "Image fixture not found: $Path"
    }

    $absolutePath = (Resolve-Path $Path).Path

    $raw = & curl.exe `
        --silent `
        --show-error `
        --fail `
        -X POST `
        -F "file=@$absolutePath" `
        $url

    if ($LASTEXITCODE -ne 0) {
        throw "Image inspection request failed."
    }

    return ($raw | Out-String | ConvertFrom-Json)
}

Write-Host "`nTEST 1: CLEAR HANDWRITTEN NOTES" -ForegroundColor Cyan

$clear = Inspect-Image `
    ".\fixtures\documents\clear-notes.jpg"

Assert-Equal "Clear image request successful" $clear.ok $true

Assert-Equal "Clear image kind" $clear.kind "image"

Assert-Equal "Clear image width" $clear.document.width 960

Assert-Equal "Clear image height" $clear.document.height 1280

Assert-Equal "Clear image quality status" `
    $clear.document.quality.qualityStatus `
    "no_obvious_quality_issues"

Assert-Equal "Clear image readability not assumed" `
    $clear.document.quality.readabilityStatus `
    "not_yet_assessed"

Assert-Equal "Clear image AI usage" `
    $clear.metadata.aiUsed $false

Assert-True "Clear image preview generated" `
    ($clear.previewDataUrl.StartsWith("data:image/jpeg;base64,"))

Assert-Equal "Clear image document ID length" `
    $clear.document.documentId.Length 64

Write-Host "`nClear image metrics:" -ForegroundColor Cyan

$clear.document.metrics | ConvertTo-Json

Write-Host "`nTEST 2: BLURRED HANDWRITTEN NOTES" -ForegroundColor Cyan

$blurred = Inspect-Image `
    ".\fixtures\documents\blurred-notes.jpg"

Assert-Equal "Blurred image request successful" `
    $blurred.ok $true

Assert-Equal "Blurred image kind" `
    $blurred.kind "image"

Assert-Equal "Blurred image quality status" `
    $blurred.document.quality.qualityStatus `
    "visual_review_recommended"

Assert-True "Potential blur detected" `
    ($blurred.document.quality.flags -contains "potential_blur_or_sparse_content")

Assert-Equal "Blurred image readability not assumed" `
    $blurred.document.quality.readabilityStatus `
    "not_yet_assessed"

Assert-Equal "Blurred image AI usage" `
    $blurred.metadata.aiUsed $false

Assert-Equal "Evidence not falsely persisted" `
    $blurred.metadata.evidencePersisted $false

Assert-True "Blurred image preview generated" `
    ($blurred.previewDataUrl.StartsWith("data:image/jpeg;base64,"))

Write-Host "`nBlurred image metrics:" -ForegroundColor Cyan

$blurred.document.metrics | ConvertTo-Json

Write-Host "`nQuality flags:" -ForegroundColor Cyan

$blurred.document.quality.flags

Write-Host "`nTEST 3: DOCUMENT IDENTITY AND COMPARISON" -ForegroundColor Cyan

Assert-True "Different files have different document IDs" `
    ($clear.document.documentId -ne $blurred.document.documentId)

Assert-True "Clear image has higher sharpness" `
    ($clear.document.metrics.laplacianVariance -gt $blurred.document.metrics.laplacianVariance)

$repeated = Inspect-Image `
    ".\fixtures\documents\clear-notes.jpg"

Assert-Equal "Repeated upload has identical document ID" `
    $repeated.document.documentId `
    $clear.document.documentId

Write-Host "`n$passed IMAGE API CHECKS PASSED" -ForegroundColor Green

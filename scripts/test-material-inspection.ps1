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

function Inspect-Material {
    param([string]$Path)

    if (!(Test-Path $Path)) {
        throw "Fixture not found: $Path"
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
        throw "Material inspection request failed."
    }

    return ($raw | Out-String | ConvertFrom-Json)
}

Write-Host "`nTEST 1: PDF INSPECTION" -ForegroundColor Cyan

$pdf = Inspect-Material `
    ".\fixtures\documents\control-systems-syllabus.pdf"

Assert-Equal "PDF request successful" $pdf.ok $true
Assert-Equal "PDF kind" $pdf.kind "pdf"
Assert-Equal "Total PDF pages" $pdf.document.totalPages 5
Assert-Equal "Processed PDF pages" $pdf.document.processedPageCount 5
Assert-Equal "Digital text pages" $pdf.document.digitalTextPageCount 5
Assert-Equal "Extracted characters" $pdf.document.totalCharacters 240
Assert-Equal "PDF fully processed" $pdf.document.fullyProcessed $true
Assert-Equal "PDF AI usage" $pdf.metadata.aiUsed $false
Assert-Equal "PDF evidence not persisted" $pdf.metadata.evidencePersisted $false
Assert-Equal "PDF document ID length" $pdf.document.documentId.Length 64

Write-Host "`nExtracted PDF content:" -ForegroundColor Cyan

foreach ($page in $pdf.document.pages) {
    Write-Host "Page $($page.pageNumber): $($page.text)"
}

Write-Host "`nTEST 2: INVALID FILE REJECTION" -ForegroundColor Cyan

$tempFile = Join-Path `
    ([System.IO.Path]::GetTempPath()) `
    "exam-pilot-invalid-material.txt"

try {
    Set-Content `
        -Path $tempFile `
        -Value "Unsupported material"

    $status = & curl.exe `
        --silent `
        --show-error `
        -o NUL `
        -w "%{http_code}" `
        -X POST `
        -F "file=@$tempFile" `
        $url

    Assert-Equal "Unsupported format rejected" "$status" "415"
}
finally {
    Remove-Item $tempFile -ErrorAction SilentlyContinue
}

Write-Host "`n$passed API CHECKS PASSED" -ForegroundColor Green

$ErrorActionPreference = "Stop"

$profile = @{
    studentName = "Sneha Kulkarni"
    subject = "Control Systems"
    currentTime = "2026-12-14T21:40:00+05:30"
    examTime = "2026-12-17T10:00:00+05:30"
    internalObtained = 18
    internalMaximum = 30
    externalMaximum = 70
    passingTotal = 40
    targetTotal = 60
    additionalBufferMinutes = 480

    commitments = @(
        @{
            name = "Monday sleep"
            start = "2026-12-14T23:00:00+05:30"
            end = "2026-12-15T06:00:00+05:30"
            category = "sleep"
        },
        @{
            name = "Tuesday laboratory"
            start = "2026-12-15T14:00:00+05:30"
            end = "2026-12-15T18:00:00+05:30"
            category = "academic"
        },
        @{
            name = "Tuesday sleep"
            start = "2026-12-15T23:00:00+05:30"
            end = "2026-12-16T06:00:00+05:30"
            category = "sleep"
        },
        @{
            name = "Wednesday engagement"
            start = "2026-12-16T19:00:00+05:30"
            end = "2026-12-16T21:00:00+05:30"
            category = "personal"
        },
        @{
            name = "Wednesday sleep"
            start = "2026-12-16T23:00:00+05:30"
            end = "2026-12-17T06:00:00+05:30"
            category = "sleep"
        }
    )
}

$url = "http://127.0.0.1:3000/api/student-profile"

$response = Invoke-RestMethod `
    -Uri $url `
    -Method Post `
    -ContentType "application/json" `
    -Body ($profile | ConvertTo-Json -Depth 10)

$response | ConvertTo-Json -Depth 15

function Assert-Equal {
    param($Name, $Actual, $Expected)

    if ($Actual -ne $Expected) {
        throw "$Name failed. Expected $Expected; received $Actual"
    }

    Write-Host "[PASS] $Name" -ForegroundColor Green
}

Assert-Equal "Successful response" $response.ok $true
Assert-Equal "Passing marks" $response.marks.requiredToPass 22
Assert-Equal "Target marks" $response.marks.requiredForTarget 42
Assert-Equal "Total period" $response.time.totalMinutes 3620
Assert-Equal "Protected sleep" $response.time.protectedSleepMinutes 1260
Assert-Equal "Blocked commitments" $response.time.blockedMinutes 1620
Assert-Equal "Reserved buffer" $response.time.reservedBufferMinutes 480
Assert-Equal "Available study minutes" $response.time.availableStudyMinutes 1520
Assert-Equal "Free study windows" $response.time.freeWindows.Count 6
Assert-Equal "AI not used" $response.metadata.aiUsed $false

$invalidProfile = $profile.Clone()
$invalidProfile.internalObtained = 35
$rejected = $false

try {
    Invoke-RestMethod `
        -Uri $url `
        -Method Post `
        -ContentType "application/json" `
        -Body ($invalidProfile | ConvertTo-Json -Depth 10) |
        Out-Null
}
catch {
    if (
        $_.Exception.Response -and
        [int]$_.Exception.Response.StatusCode -eq 400
    ) {
        $rejected = $true
    }
    else {
        throw
    }
}

Assert-Equal "Invalid marks rejected" $rejected $true

Write-Host ""
Write-Host "ALL 11 API CHECKS PASSED" -ForegroundColor Green

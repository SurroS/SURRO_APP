param(
    [Parameter(ValueFromRemainingArguments=$true)]
    [string[]]$EasArgs
)

# Generic EAS wrapper — loads EXPO_TOKEN and handles APP_ENV + auto-submit
# Usage: powershell -ExecutionPolicy Bypass -File scripts/eas.ps1 build --profile staging --platform android
#        powershell -ExecutionPolicy Bypass -File scripts/eas.ps1 submit --platform android --profile staging

$envContent = Get-Content -Path ".env" -ErrorAction SilentlyContinue
foreach ($line in $envContent) {
    if ($line -match '^\s*EXPO_TOKEN\s*=\s*(.*)\s*$') {
        $val = $matches[1].Trim().Trim('"').Trim("'")
        if ($val) { $env:EXPO_TOKEN = $val }
        break
    }
}

if (-not $env:EXPO_TOKEN) {
    Write-Error "EXPO_TOKEN not found in .env file or environment"
    exit 1
}

# If this is a build command, auto-set APP_ENV from --profile for single-branch usage
$isBuild = $EasArgs -contains "build"
if ($isBuild -and -not $env:APP_ENV) {
    $profileIdx = [Array]::IndexOf($EasArgs, "--profile")
    if ($profileIdx -ne -1 -and $profileIdx + 1 -lt $EasArgs.Count) {
        $profile = $EasArgs[$profileIdx + 1]
        switch ($profile) {
            "staging"    { $env:APP_ENV = "staging"; $env:EXPO_PUBLIC_APP_ENV = "staging" }
            "production" { $env:APP_ENV = "production"; $env:EXPO_PUBLIC_APP_ENV = "production" }
            "development"{ $env:APP_ENV = "development"; $env:EXPO_PUBLIC_APP_ENV = "development" }
        }
        if ($env:APP_ENV) { Write-Host "Auto-set APP_ENV=$env:APP_ENV from --profile $profile" }
    }
}

# Auto-append --auto-submit for staging/production builds if not already present
if ($isBuild -and ($env:APP_ENV -eq "staging" -or $env:APP_ENV -eq "production")) {
    if ($EasArgs -notcontains "--auto-submit") {
        $EasArgs += "--auto-submit"
        Write-Host "Auto-appended --auto-submit for $env:APP_ENV build"
    }
}

Write-Host "eas $($EasArgs -join ' ')"
& eas @EasArgs
exit $LASTEXITCODE

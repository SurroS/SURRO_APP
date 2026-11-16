param(
    [Parameter(Mandatory=$true)]
    [ValidateSet("development","staging","production")]
    [string]$Profile,
    [Parameter(Mandatory=$true)]
    [ValidateSet("android","ios","all")]
    [string]$Platform
)

# Load EXPO_TOKEN from .env so single-branch usage works without manual export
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

# Auto-set APP_ENV based on --profile (mirrors run-eas.mjs)
if (-not $env:APP_ENV) {
    switch ($Profile) {
        "staging"    { $env:APP_ENV = "staging"; $env:EXPO_PUBLIC_APP_ENV = "staging" }
        "production" { $env:APP_ENV = "production"; $env:EXPO_PUBLIC_APP_ENV = "production" }
        "development"{ $env:APP_ENV = "development"; $env:EXPO_PUBLIC_APP_ENV = "development" }
    }
    Write-Host "Auto-set APP_ENV=$env:APP_ENV from profile $Profile"
}

Write-Host "Building with profile: $Profile, platform: $Platform, APP_ENV=$env:APP_ENV"

# Auto-submit for staging and production on single branch
$autoSubmit = if ($Profile -eq "staging" -or $Profile -eq "production") { "--auto-submit" } else { "" }

if ($Platform -eq "all") {
    eas build --profile $Profile --platform all --non-interactive $autoSubmit
} else {
    eas build --profile $Profile --platform $Platform --non-interactive $autoSubmit
}

# Run relative to the script, including when launched from another folder.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$manifest = Get-Content -Raw -LiteralPath 'manifest.json' | ConvertFrom-Json
$output = Join-Path $root 'dist'
$zipFile = Join-Path $output "Video-skipping-and-anime-TV-series-tracking-assistant-v$($manifest.version).zip"

# Files to include
$filesToZip = @(
    "manifest.json",
    "src",
    "README.md",
    "PRIVACY.md",
    "_locales",
    "releases"
)

# Check if files exist
foreach ($file in $filesToZip) {
    if (-not (Test-Path $file)) {
        Write-Error "File missing: $file"
        exit 1
    }
}

New-Item -ItemType Directory -Path $output -Force | Out-Null

# Remove old zip if exists
if (Test-Path $zipFile) {
    Remove-Item -LiteralPath $zipFile
}

# Create zip file
Compress-Archive -Path $filesToZip -DestinationPath $zipFile

Write-Host "Done! File created: $zipFile"
Write-Host "You can upload this file to the Chrome Web Store Dashboard."

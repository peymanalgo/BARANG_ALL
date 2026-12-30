# Build the hosting package: database dump + two zip files in storage\export
#   b2b-site.zip   whole project without development folders (code, assets, seed images)
#   b2b-film.zip   public/media/film only (kept apart so every zip stays below common upload limits)
#   b2b-for-host.sql  full MySQL dump for phpMyAdmin import
# Run from PowerShell:  powershell -ExecutionPolicy Bypass -File tools\pack-deploy.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$tar = Join-Path $env:SystemRoot 'System32\tar.exe'
$export = Join-Path $root 'storage\export'
New-Item -ItemType Directory -Force -Path $export | Out-Null

# Version record of the package for the control panel updater ("بروزرسانی سیستم"): the commit it was built from.
# The file is git-ignored and only travels inside the package; the updater on the host refuses a package of uncommitted changes.
$sha = (& git rev-parse HEAD 2>$null)
if ($sha) {
    $changes = @(& git status --porcelain -- . 2>$null) | Where-Object { $_ -notmatch '^ ?D ' }   # a deleted file cannot be inside the package
    $dirty = $changes.Count -gt 0
    $stamp = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
    $json = '{"sha":"' + $sha + '","date":"' + $stamp + '","source":"pack","dirty":' + $(if ($dirty) { 'true' } else { 'false' }) + '}'
    [System.IO.File]::WriteAllText((Join-Path $root 'config\version.json'), $json)
    if ($dirty) {
        Write-Host ('package built from commit ' + $sha.Substring(0, 7) + ' WITH UNCOMMITTED CHANGES: the updater on the host stays disabled until this is committed and pushed') -ForegroundColor Yellow
    } else {
        Write-Host ('package built from commit ' + $sha.Substring(0, 7)) -ForegroundColor Green
    }
}

Write-Host '[1/3] database dump ...' -ForegroundColor Cyan
docker compose exec -T app php bin/console.php db:dump storage/export/b2b-for-host.sql
if ($LASTEXITCODE -ne 0) { throw 'db:dump failed - is the docker project running?' }

$excludes = @(
    './UI', './tools', './.git', './docker', './Dockerfile', './docker-compose.yml', './.dockerignore', './.gitignore',
    './storage/cache/*', './storage/logs/*', './storage/export', './storage/i18n-work', './storage/secret.key', './storage/schema.v*', './.env'
)
$common = @('-a', '-c', '-f')
$tarArgs = @()
foreach ($x in $excludes) { $tarArgs += "--exclude=$x" }

Write-Host '[2/3] b2b-site.zip ...' -ForegroundColor Cyan
$site = Join-Path $export 'b2b-site.zip'
Remove-Item -Force -ErrorAction SilentlyContinue $site
& $tar @common $site @tarArgs --exclude=./public/media/film .
if ($LASTEXITCODE -ne 0) { throw 'packing b2b-site.zip failed' }

Write-Host '[3/3] b2b-film.zip ...' -ForegroundColor Cyan
$film = Join-Path $export 'b2b-film.zip'
Remove-Item -Force -ErrorAction SilentlyContinue $film
& $tar @common $film @tarArgs ./public/media/film
if ($LASTEXITCODE -ne 0) { throw 'packing b2b-film.zip failed' }

Write-Host ''
Get-ChildItem $export -File | Where-Object { $_.Name -like 'b2b-*' } | ForEach-Object {
    '{0,-20} {1,8:N1} MB' -f $_.Name, ($_.Length / 1MB)
}
Write-Host ''
Write-Host 'Next: upload the zips and the .sql to DirectAdmin - see DEPLOY-DirectAdmin.md' -ForegroundColor Green

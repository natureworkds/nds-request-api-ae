param([Parameter(Mandatory=$true)][string]$AeRoot, [string]$Browser = '')
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
  & "$PSScriptRoot\verify-package.ps1"
  if ((node -v) -ne 'v22.22.2') { throw 'Node 22.22.2 required' }
  $cfg = Get-Content -Raw -Encoding UTF8 validation.seed.json | ConvertFrom-Json
  $ae = (Resolve-Path $AeRoot).Path
  $templ = Join-Path (Split-Path $ae -Parent) 'nds-web-templ'
  if (!(Test-Path "$templ\package.json")) { throw 'Sibling nds-web-templ repository not found' }
  $cfg.templ = $templ
  $cfg.installedHost = $templ
  if ($Browser) { $cfg.browser = (Resolve-Path $Browser).Path }
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  [IO.File]::WriteAllText((Join-Path $PSScriptRoot 'validation.local.json'), ($cfg | ConvertTo-Json -Depth 10), $utf8)
  docker compose up -d --wait
  if ($LASTEXITCODE -ne 0) { throw 'Docker services failed' }
  node restore-database.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Restore refused/failed; inspect local output. No existing database is overwritten.' }
  Write-Host 'Ready. Run tests from the AE repository using validation.local.json. Keep this private directory out of Git.'
} finally { Pop-Location }

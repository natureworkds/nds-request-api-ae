$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$manifest = Get-Content -Raw -Encoding UTF8 (Join-Path $root 'manifest.json') | ConvertFrom-Json
foreach ($file in $manifest.files.PSObject.Properties) {
  $target = [IO.Path]::GetFullPath((Join-Path $root $file.Name))
  if (!$target.StartsWith($root + [IO.Path]::DirectorySeparatorChar)) { throw 'Unsafe manifest path' }
  if ((Get-FileHash -Algorithm SHA256 $target).Hash.ToLowerInvariant() -ne $file.Value) { throw "Hash mismatch: $($file.Name)" }
}
Write-Host 'Payload hashes verified. This does not verify Windows acceptance or replace trust in the delivered archive.'

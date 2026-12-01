$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
  if (!(Test-Path validation.local.json)) { throw 'Run setup-windows.ps1 first' }
  $cfg = Get-Content -Raw -Encoding UTF8 validation.local.json | ConvertFrom-Json
  $java = if ($cfg.java) { $cfg.java } elseif ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin\java.exe' } else { 'java' }
  $config = [Uri]((Resolve-Path $cfg.springConfig).Path)
  $jar = (Resolve-Path $cfg.jar).Path
  $argsForJava = @('-jar', $jar, '--spring.profiles.active=dev', '--captcha.enable=false', '--server.address=127.0.0.1', '--server.port=8080', ('--spring.config.additional-location=' + $config.AbsoluteUri))
  & $java @argsForJava
  if ($LASTEXITCODE -ne 0) { throw "Java exited $LASTEXITCODE" }
} finally { Pop-Location }

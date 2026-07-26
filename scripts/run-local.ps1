[CmdletBinding()]
param(
  [ValidateRange(1024, 65535)]
  [int]$Port = 4173,
  [switch]$NoBrowser,
  [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$viteEntry = Join-Path $projectRoot 'node_modules\vite\bin\vite.js'

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js was not found. Install Node.js 20 or newer.'
}
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
  throw 'npm.cmd was not found. Check the Node.js installation.'
}
if (-not (Test-Path -LiteralPath $viteEntry)) {
  throw 'Dependencies are missing. Run npm.cmd install in the project root first.'
}

Push-Location $projectRoot
try {
  Write-Host 'Building the local submission version (LLM disabled)...'
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) {
    throw 'The build failed.'
  }

  $url = "http://127.0.0.1:$Port/"
  $server = Start-Process -FilePath 'node' `
    -ArgumentList @($viteEntry, 'preview', '--host', '127.0.0.1', '--port', "$Port", '--strictPort') `
    -WorkingDirectory $projectRoot `
    -WindowStyle Hidden `
    -PassThru

  try {
    $ready = $false
    foreach ($attempt in 1..40) {
      if ($server.HasExited) {
        throw "The local server exited with code $($server.ExitCode)."
      }
      try {
        $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 1
        if ($response.StatusCode -eq 200) {
          $ready = $true
          break
        }
      } catch {
        Start-Sleep -Milliseconds 250
      }
    }
    if (-not $ready) {
      throw 'The local server did not become ready within 10 seconds.'
    }

    Write-Host ''
    Write-Host 'Pose Canvas is ready:'
    Write-Host $url -ForegroundColor Cyan
    if ($CheckOnly) {
      Write-Host 'Local startup check passed.'
      return
    }
    Write-Host 'Press Ctrl+C in this window to stop it.'
    if (-not $NoBrowser) {
      Start-Process $url
    }
    $server.WaitForExit()
  } finally {
    if ($server -and -not $server.HasExited) {
      Stop-Process -Id $server.Id -ErrorAction SilentlyContinue
    }
  }
} finally {
  Pop-Location
}

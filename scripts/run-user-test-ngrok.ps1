[CmdletBinding()]
param(
  [ValidateSet('amazon', 'facebook', 'github', 'gitlab', 'google', 'linkedin', 'microsoft', 'twitch')]
  [string]$OAuthProvider = 'google',

  [Parameter(Mandatory = $true)]
  [ValidateNotNullOrEmpty()]
  [string[]]$AllowedEmail,

  [ValidateRange(1024, 65535)]
  [int]$Port = 4317
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$ngrokProcess = $null
$companionProcess = $null
$policyPath = $null

function Stop-OwnedProcess {
  param([System.Diagnostics.Process]$Process)
  if ($null -ne $Process) {
    $Process.Refresh()
    if (-not $Process.HasExited) {
      Stop-Process -Id $Process.Id -Force -ErrorAction SilentlyContinue
      Wait-Process -Id $Process.Id -ErrorAction SilentlyContinue
    }
  }
}

function Assert-EmailAddress {
  param([string]$Value)
  try {
    $address = [System.Net.Mail.MailAddress]::new($Value)
  }
  catch {
    throw 'Each -AllowedEmail value must be a valid email address.'
  }
  if ($address.Address -ne $Value) {
    throw 'Each -AllowedEmail value must contain only one email address.'
  }
}

try {
  $emails = @(
    $AllowedEmail |
      ForEach-Object { $_.Trim().ToLowerInvariant() } |
      Where-Object { $_ } |
      Select-Object -Unique
  )
  if ($emails.Count -lt 1) {
    throw 'At least one -AllowedEmail value is required.'
  }
  $emails | ForEach-Object { Assert-EmailAddress $_ }

  $ngrok = Get-Command ngrok.exe -ErrorAction SilentlyContinue
  if ($null -eq $ngrok) {
    $ngrok = Get-Command ngrok -ErrorAction SilentlyContinue
  }
  if ($null -eq $ngrok) {
    throw 'ngrok CLI was not found on PATH.'
  }
  $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if ($null -eq $npm) {
    throw 'npm.cmd was not found on PATH.'
  }
  $node = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($null -eq $node) {
    $node = Get-Command node -ErrorAction SilentlyContinue
  }
  if ($null -eq $node) {
    throw 'Node.js was not found on PATH.'
  }

  & $npm.Source run build
  if ($LASTEXITCODE -ne 0) {
    throw "Frontend build failed with exit code $LASTEXITCODE."
  }
  & $npm.Source --prefix companion run build
  if ($LASTEXITCODE -ne 0) {
    throw "Companion build failed with exit code $LASTEXITCODE."
  }

  $quotedEmails = @(
    $emails | ForEach-Object { "'$($_.Replace("'", "''"))'" }
  )
  $denyExpression =
    "!(actions.ngrok.oauth.identity.email in [$($quotedEmails -join ', ')])"
  $policy = @{
    on_http_request = @(
      @{
        actions = @(
          @{
            type = 'oauth'
            config = @{ provider = $OAuthProvider }
          }
        )
      },
      @{
        expressions = @($denyExpression)
        actions = @(
          @{
            type = 'deny'
            config = @{ status_code = 403 }
          }
        )
      }
    )
  }
  $policyPath = [System.IO.Path]::GetTempFileName()
  $policyJson = $policy | ConvertTo-Json -Depth 8 -Compress
  [System.IO.File]::WriteAllText(
    $policyPath,
    $policyJson,
    [System.Text.UTF8Encoding]::new($false)
  )

  $ngrokProcess = Start-Process `
    -FilePath $ngrok.Source `
    -ArgumentList @('http', "$Port", "--traffic-policy-file=$policyPath") `
    -WorkingDirectory $repoRoot `
    -WindowStyle Hidden `
    -PassThru

  $publicOrigin = $null
  $deadline = [DateTime]::UtcNow.AddSeconds(20)
  while ([DateTime]::UtcNow -lt $deadline -and $null -eq $publicOrigin) {
    $ngrokProcess.Refresh()
    if ($ngrokProcess.HasExited) {
      throw "ngrok exited before publishing a tunnel (exit code $($ngrokProcess.ExitCode))."
    }
    try {
      $tunnels = Invoke-RestMethod `
        -Uri 'http://127.0.0.1:4040/api/tunnels' `
        -TimeoutSec 2
      $publicOrigin = @(
        $tunnels.tunnels |
          Where-Object {
            $_.public_url -is [string] -and
            $_.public_url.StartsWith('https://') -and
            $_.config.addr -match ":$Port/?$"
          } |
          ForEach-Object { $_.public_url }
      )[0]
    }
    catch {
      Start-Sleep -Milliseconds 250
    }
  }
  if ([string]::IsNullOrWhiteSpace($publicOrigin)) {
    throw 'ngrok did not publish an HTTPS tunnel within 20 seconds.'
  }

  $previousOrigin = [Environment]::GetEnvironmentVariable(
    'POSE_COMPANION_DEV_ORIGIN',
    'Process'
  )
  $previousPort = [Environment]::GetEnvironmentVariable(
    'POSE_COMPANION_PORT',
    'Process'
  )
  try {
    [Environment]::SetEnvironmentVariable(
      'POSE_COMPANION_DEV_ORIGIN',
      $publicOrigin,
      'Process'
    )
    [Environment]::SetEnvironmentVariable(
      'POSE_COMPANION_PORT',
      "$Port",
      'Process'
    )
    $companionProcess = Start-Process `
      -FilePath $node.Source `
      -ArgumentList @('companion/dist-server/server.js') `
      -WorkingDirectory $repoRoot `
      -WindowStyle Hidden `
      -PassThru
  }
  finally {
    [Environment]::SetEnvironmentVariable(
      'POSE_COMPANION_DEV_ORIGIN',
      $previousOrigin,
      'Process'
    )
    [Environment]::SetEnvironmentVariable(
      'POSE_COMPANION_PORT',
      $previousPort,
      'Process'
    )
  }

  $healthUrl = "http://127.0.0.1:$Port/health"
  $companionReady = $false
  $companionDeadline = [DateTime]::UtcNow.AddSeconds(20)
  while ([DateTime]::UtcNow -lt $companionDeadline) {
    $companionProcess.Refresh()
    if ($companionProcess.HasExited) {
      throw "Companion exited before it became ready (exit code $($companionProcess.ExitCode))."
    }
    try {
      $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2
      if ($null -ne $health -and $health.connected) {
        $companionReady = $true
        break
      }
    }
    catch {
      Start-Sleep -Milliseconds 250
    }
  }
  if (-not $companionReady) {
    throw 'Companion did not become ready within 20 seconds.'
  }

  Write-Host "Authenticated user-test URL: $publicOrigin"
  Write-Host 'Press Ctrl+C to stop the Companion and ngrok processes started here.'
  while ($true) {
    Start-Sleep -Milliseconds 500
    $ngrokProcess.Refresh()
    $companionProcess.Refresh()
    if ($ngrokProcess.HasExited) {
      throw "ngrok exited unexpectedly (exit code $($ngrokProcess.ExitCode))."
    }
    if ($companionProcess.HasExited) {
      throw "Companion exited unexpectedly (exit code $($companionProcess.ExitCode))."
    }
  }
}
finally {
  Stop-OwnedProcess $companionProcess
  Stop-OwnedProcess $ngrokProcess
  if ($null -ne $policyPath -and (Test-Path -LiteralPath $policyPath)) {
    Remove-Item -LiteralPath $policyPath -Force
  }
}

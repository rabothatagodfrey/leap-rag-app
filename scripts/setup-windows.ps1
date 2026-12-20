# Leap - one-time setup for Windows (run setup-windows.cmd in the repo root)
# Installs pnpm, installs packages for api/ and web/, and creates the database.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

function Step($msg) { Write-Host ""; Write-Host ">> $msg" -ForegroundColor Cyan }
function Done($msg) { Write-Host "   OK  $msg" -ForegroundColor Green }
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' +
              [Environment]::GetEnvironmentVariable('Path', 'User')
}

try {
  Step "Checking Node.js"
  Refresh-Path
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "   Node.js not found. Installing Node.js LTS with winget..."
    winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
    Refresh-Path
  }
  Done ("Node " + (node -v))

  Step "Allowing PowerShell to run npm/pnpm scripts (current user only)"
  Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
  Done "Execution policy set to RemoteSigned"

  Step "Installing pnpm"
  if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    npm install -g pnpm@12
    Refresh-Path
  }
  Done ("pnpm " + (pnpm -v))

  Step "Installing API packages (api/)"
  Set-Location (Join-Path $root 'api')
  if (-not (Test-Path '.env')) { Copy-Item '.env.example' '.env'; Write-Host "   Created api\.env - check DATABASE_URL and BETTER_AUTH_SECRET" }
  pnpm install
  Done "API packages installed"

  Step "Creating the database and tables"
  pnpm db:create
  pnpm db:push
  Done "Database ready"

  Step "Installing web packages (web/)"
  Set-Location (Join-Path $root 'web')
  if (-not (Test-Path '.env.local')) { Copy-Item '.env.example' '.env.local' }
  pnpm install
  Done "Web packages installed"

  Write-Host ""
  Write-Host "All set. Double-click dev.cmd in the leap-rag-app folder to start Leap." -ForegroundColor Green
}
catch {
  Write-Host ""
  Write-Host "Setup stopped: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host "Copy the messages above and send them to Claude."
}

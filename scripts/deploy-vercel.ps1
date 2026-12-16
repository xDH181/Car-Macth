$ErrorActionPreference = "Stop"
$ProjectDir = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectDir

Write-Host "=== CarMatch-Demo -> Vercel Production Deploy ===" -ForegroundColor Cyan

# Check if already logged in to Vercel CLI
$whoami = $null
try {
  $whoami = npx --yes vercel whoami 2>$null
} catch {
  $whoami = $null
}

if (-not $whoami) {
  Write-Host "Chua dang nhap Vercel CLI. Se mo trinh duyet de xac nhan dang nhap 1 lan duy nhat..." -ForegroundColor Yellow
  npx --yes vercel login
  if ($LASTEXITCODE -ne 0) {
    throw "Dang nhap Vercel that bai."
  }
} else {
  Write-Host "Da dang nhap Vercel CLI voi tai khoan: $whoami" -ForegroundColor Green
}

Write-Host "Dang dong goi va deploy len Vercel Production..." -ForegroundColor Cyan
npx --yes vercel --prod --yes
if ($LASTEXITCODE -ne 0) {
  throw "Deploy Vercel that bai."
}

Write-Host ""
Write-Host "=== DEPLOY HOAN TAT ===" -ForegroundColor Green
Write-Host "Cac duong dan su dung 24/7:"
Write-Host "  - Level Editor : https://carmatch-demo.vercel.app/#/editor"
Write-Host "  - Trang choi   : https://carmatch-demo.vercel.app/#/play"
Write-Host "  - Dashboard    : https://carmatch-demo.vercel.app/#/dashboard"

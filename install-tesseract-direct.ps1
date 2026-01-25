# Direct Tesseract Installation Script
# Downloads and installs Tesseract directly

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Tesseract Direct Installation" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$installerUrl = "https://github.com/UB-Mannheim/tesseract/releases/download/v5.3.3.20231005/tesseract-ocr-w64-setup-5.3.3.20231005.exe"
$installerPath = "$env:TEMP\tesseract-setup.exe"
$installDir = "C:\Program Files\Tesseract-OCR"

Write-Host "1. Downloading Tesseract installer..." -ForegroundColor Yellow
Write-Host "   URL: $installerUrl" -ForegroundColor Gray
Write-Host "   Saving to: $installerPath" -ForegroundColor Gray

try {
    # Create WebRequest object with proper settings
    $webClient = New-Object System.Net.WebClient
    $webClient.Headers.Add("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
    $webClient.DownloadFile($installerUrl, $installerPath)
    Write-Host "   Download completed!" -ForegroundColor Green
} catch {
    Write-Host "   Download failed: $_" -ForegroundColor Red
    Write-Host ""
    Write-Host "Please download manually from:" -ForegroundColor Yellow
    Write-Host "   https://github.com/UB-Mannheim/tesseract/releases" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Look for: tesseract-ocr-w64-setup-5.x.x.exe" -ForegroundColor Gray
    pause
    exit 1
}

Write-Host ""
Write-Host "2. Running installer..." -ForegroundColor Yellow
Write-Host "   Please follow the installation wizard" -ForegroundColor Cyan
Write-Host "   IMPORTANT: Check 'Add to PATH' option!" -ForegroundColor Red
Write-Host ""

# Run the installer and wait
Start-Process $installerPath -Wait

Write-Host ""
Write-Host "3. Verifying installation..." -ForegroundColor Yellow

# Refresh environment variables
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

# Check if Tesseract is installed
if (Test-Path "$installDir\tesseract.exe") {
    Write-Host "   Tesseract installed to: $installDir" -ForegroundColor Green

    # Try to get version
    try {
        $version = & "$installDir\tesseract.exe" --version 2>$null
        Write-Host ""
        Write-Host "   Version info:" -ForegroundColor Cyan
        Write-Host "   $version" -ForegroundColor White
    } catch {
        Write-Host "   Could not verify version, but files exist" -ForegroundColor Yellow
    }
} else {
    Write-Host "   Tesseract not found in default location" -ForegroundColor Red
    Write-Host "   Please verify the installation" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Installation process complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Please restart this application to use OCR" -ForegroundColor Yellow
Write-Host ""

# Cleanup
Remove-Item $installerPath -ErrorAction SilentlyContinue

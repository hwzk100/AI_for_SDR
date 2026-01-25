# Tesseract OCR Installation Script
# Please run this script as Administrator

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Tesseract OCR Installation Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if Chocolatey is installed
Write-Host "1. Checking Chocolatey..." -ForegroundColor Yellow
try {
    $chocoVersion = choco --version 2>$null
    Write-Host "   Chocolatey is installed (version: $chocoVersion)" -ForegroundColor Green
} catch {
    Write-Host "   Chocolatey not found, installing..." -ForegroundColor Red
    Set-ExecutionPolicy Bypass -Scope Process -Force
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
    iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
    Write-Host "   Chocolatey installed!" -ForegroundColor Green
}

# Refresh environment variables
Write-Host ""
Write-Host "2. Refreshing environment variables..." -ForegroundColor Yellow
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

# Install Tesseract
Write-Host ""
Write-Host "3. Installing Tesseract OCR..." -ForegroundColor Yellow
try {
    choco install tesseract -y
    Write-Host "   Tesseract installed!" -ForegroundColor Green
} catch {
    Write-Host "   Installation failed, please check your network connection" -ForegroundColor Red
    exit 1
}

# Refresh environment variables again
Write-Host ""
Write-Host "4. Refreshing environment variables..." -ForegroundColor Yellow
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

# Verify installation
Write-Host ""
Write-Host "5. Verifying installation..." -ForegroundColor Yellow
try {
    $tessVersion = tesseract --version 2>$null
    Write-Host "   Tesseract successfully installed!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Version info:" -ForegroundColor Cyan
    Write-Host $tessVersion
} catch {
    Write-Host "   Cannot verify installation, please restart your computer" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Installation Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Please restart the application to use OCR" -ForegroundColor Yellow
Write-Host ""

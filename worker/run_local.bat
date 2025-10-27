@echo off
REM === Always start from the directory where this script is ===
cd /d "%~dp0"
echo ========================================
echo 🔧 Setting up local Python environment...
echo ========================================

REM Create venv if missing
if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
)

echo Activating virtual environment...
call venv\Scripts\activate

echo.
echo 📦 Installing dependencies...
python -m pip install --upgrade pip
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo.
    echo  Rasterio installation failed — attempting auto-fix...
    echo Downloading prebuilt Rasterio wheel for Windows...
    powershell -Command "Invoke-WebRequest -Uri 'https://download.lfd.uci.edu/pythonlibs/w8s7b7bc/rasterio-1.3.10-cp311-cp311-win_amd64.whl' -OutFile 'rasterio-1.3.10-cp311-cp311-win_amd64.whl'"
    if exist rasterio-1.3.10-cp311-cp311-win_amd64.whl (
        echo Installing Rasterio wheel...
        pip install rasterio-1.3.10-cp311-cp311-win_amd64.whl
        del rasterio-1.3.10-cp311-cp311-win_amd64.whl
    ) else (
        echo  Failed to download Rasterio wheel. Please install manually from:
        echo  https://www.lfd.uci.edu/~gohlke/pythonlibs/#rasterio
    )
)

echo.
echo ▶️ Running worker.py...
python worker.py
if %errorlevel% neq 0 (
    echo.
    echo  Error running worker.py — trying fallback (relative path)...
    python worker.py
)

echo.
echo Done! Press any key to exit.
pause >nul

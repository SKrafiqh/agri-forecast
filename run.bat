@echo off
echo Starting AgriForecast...
echo Server will be at http://localhost:3000
python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 3000 --reload
pause

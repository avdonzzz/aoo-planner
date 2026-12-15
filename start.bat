@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  echo First run: creating .venv and installing packages from wheels\
  python -m venv .venv || goto :err
  .venv\Scripts\python -m pip install --no-index --find-links=wheels -r requirements.txt || goto :err
)
.venv\Scripts\python run.py
goto :eof
:err
echo Setup failed. See README.md.
pause

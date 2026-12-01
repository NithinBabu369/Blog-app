@echo off
setlocal

cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo Creating virtual environment...
    python -m venv .venv
)

call ".venv\Scripts\activate.bat"

python -m pip install -r requirements.txt
python manage.py migrate

start "ScriptSpace FastAPI" cmd /k "uvicorn fastapi_service.main:app --reload --port 8001"
@REM  start "ScriptSpace Streamlit" cmd /k "streamlit run fastapi_service\streamlit_app.py"
start "ScriptSpace Django" cmd /k "python manage.py runserver"

echo Project services started.
echo Django:    http://127.0.0.1:8000
echo FastAPI:   http://127.0.0.1:8001/docs
@REM  echo Streamlit: http://127.0.0.1:8501
pause
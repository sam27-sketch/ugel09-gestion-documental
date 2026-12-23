@echo off
title Backend UGEL 09 - IA Documental
color 0A
echo.
echo  =====================================================
echo    SISTEMA UGEL 09 - BACKEND IA (Puerto 8000)
echo  =====================================================
echo.
cd /d "%~dp0..\backend"
python -m uvicorn main:app --port 8000
echo.
echo  El servidor se detuvo. Presiona cualquier tecla para cerrar.
pause > nul

@echo off
title Iniciar Sistema Completo UGEL 09
color 09
echo.
echo  Iniciando Backend (Puerto 8000) y Frontend (Puerto 3000)...
start "UGEL 09 - Backend" cmd /k "%~dp0iniciar_backend.bat"
start "UGEL 09 - Frontend" cmd /k "%~dp0iniciar_frontend.bat"
timeout /t 3 /nobreak > nul
start http://localhost:3000/

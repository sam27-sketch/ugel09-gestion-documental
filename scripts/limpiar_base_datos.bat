@echo off
title Reiniciar Base de Datos UGEL 09
color 0C
echo.
echo  =====================================================
echo    ADVERTENCIA: SE VAN A ELIMINAR TODOS LOS EXPEDIENTES
echo    Y DATOS GUARDADOS PARA EMPEZAR DESDE CERO
echo  =====================================================
echo.
set /p confirm=Estas seguro que deseas vaciar las tablas? (S/N): 
if /i not "%confirm%"=="S" (
    echo Operacion cancelada por el usuario.
    pause
    exit /b
)

echo.
echo  Limpiando tablas en Supabase...
cd /d "%~dp0..\backend"
python scripts/limpiar_tablas.py
echo.
pause

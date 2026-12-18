@echo off
setlocal
if not defined PRISMA_RUNTIME set "PRISMA_RUNTIME=%LOCALAPPDATA%\Prisma-RTX"
if exist "%~dp0..\..\..\local\bultra-env\Scripts\python.exe" set "PRISMA_RUNTIME=%~dp0..\..\..\local"
if not exist "%PRISMA_RUNTIME%" mkdir "%PRISMA_RUNTIME%" || goto :err
pushd "%PRISMA_RUNTIME%" || goto :err
if not exist "fluoddity-src\.git" git clone --no-checkout https://github.com/aphid91/Fluoddity3D.git fluoddity-src || goto :err
if not exist "fluoddity-src\sim.py" git -C fluoddity-src checkout --detach 3d0ab24630c56c3e7c65267ea7637c7646c48d78 || goto :err
if not exist "optix-dev\.git" git clone --no-checkout https://github.com/NVIDIA/optix-dev.git optix-dev || goto :err
if not exist "optix-dev\include\optix.h" git -C optix-dev checkout --detach f1f6dd803f3159992d248178f6e09421c6eb8b6d || goto :err
if not exist "bultra-env\Scripts\python.exe" uv venv --python 3.12 bultra-env || goto :err
if not exist "bultra-env\Lib\site-packages\cupy" uv pip install --python bultra-env\Scripts\python.exe -r "%~dp0requirements.txt" || goto :err
echo Prisma RTX. Tieni aperta questa finestra durante il rendering.
set /a attempts=0
:restart
"bultra-env\Scripts\python.exe" -B -u "%~dp0engine.py"
if not errorlevel 1 exit /b
set /a attempts+=1
if %attempts% GTR 5 goto :failed
echo Prisma RTX interrotto. Nuovo tentativo %attempts% di 5 tra 3 secondi.
timeout /t 3 /nobreak >nul
goto :restart
:failed
echo Prisma RTX si e fermato. Controlla il messaggio sopra e se la porta 8247 e gia occupata.
pause
exit /b 1
exit /b
:err
echo Verifica che il servizio non sia gia attivo e che Git, uv e i driver NVIDIA siano disponibili.
pause
exit /b 1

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
echo Prisma RTX. Tieni aperta la finestra del servizio.
set /a attempts=0 & goto :probe
:start
"bultra-env\Scripts\python.exe" -B -u "%~dp0engine.py"
rem IF ERRORLEVEL 1 misses negative Windows exceptions. Preserve the signed code.
set "code=%errorlevel%"
if "%code%"=="0" goto :done
if "%code%"=="-1073741510" goto :done
echo [%time:~0,8%] Prisma RTX interrotto, codice %code%.
if %attempts% GEQ 5 goto :failed
set /a attempts+=1
echo Nuovo tentativo %attempts% di 5 tra 3 secondi.
timeout /t 3 /nobreak >nul
goto :probe
:running
echo Prisma RTX e gia attivo in un'altra finestra. Questa si chiude da sola.
timeout /t 6 >nul
:done
popd
exit /b 0
:failed
echo Prisma RTX si e fermato dopo cinque tentativi. Controlla il messaggio sopra e se la porta 8247 e gia occupata.
pause
popd
exit /b 1
:err
echo Verifica che il servizio non sia gia attivo e che Git, uv e i driver NVIDIA siano disponibili.
pause
exit /b 1

:probe
rem Check again after each backoff. Only a Prisma light service should win the port.
if exist "%SystemRoot%\System32\curl.exe" (
  "%SystemRoot%\System32\curl.exe" -q -fs --noproxy "*" --connect-timeout 1 --max-time 2 -H "Origin: https://frangiacorta.github.io" http://127.0.0.1:8247/health 2>nul | "%SystemRoot%\System32\findstr.exe" /R /C:"gpu.*version.*2" /C:"version.*2.*gpu" >nul && goto :running
)
goto :start

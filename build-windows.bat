@echo off
cd /d "%~dp0"
call npm install || goto :fail
call npm run dist || goto :fail
echo Done: dist\MiniBrowser.exe
pause
exit /b 0
:fail
echo Build failed, see messages above.
pause
exit /b 1

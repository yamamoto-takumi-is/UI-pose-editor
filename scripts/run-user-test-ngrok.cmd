@echo off
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "%~dp0run-user-test-ngrok.ps1" %*
exit /b %errorlevel%

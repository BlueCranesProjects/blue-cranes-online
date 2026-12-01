@echo off
title Blue Cranes - switch on the daily backup
schtasks /Create /F /TN "Blue Cranes daily backup" /SC DAILY /ST 05:45 /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Minimized -File C:\BlueCranes\bc-backup.ps1"
echo.
echo The backup now runs every day at 05:45.
echo It saves the jobs of the day before to Google Drive \ My Drive \ Blue Cranes backups.
echo This computer must be on and signed in. To stop it: open Task Scheduler
echo and disable "Blue Cranes daily backup".
pause

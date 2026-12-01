# Blue Cranes - daily backup (runs at 05:45, before the 6am print run)
# Opens Admin with ?backup=auto. Admin saves the jobs since the last daily backup (normally yesterday's) as
#   BC-BACKUP_<from>_to_<to>.zip  (or "... part 1.zip", "... part 2.zip" when there are many jobs)
#   BC-BACKUP_DONE_<date>.txt     (written last, also when there were no jobs)
# in Downloads. This program then moves them to the Google Drive backup folder.
# The log of each day is in C:\BlueCranes\Logs\backup-<date>.txt
param([switch]$NoChrome)

# ---------------- settings: change these, then save ----------------
$BackupFolder  = ''              # empty = found by itself: <Google Drive>\My Drive\Blue Cranes backups
$AdminUrl      = 'https://bluecranesprojects.github.io/blue-cranes-online/admin/?backup=auto'
$ChromeProfile = ''              # Chrome profile folder if Admin is signed in on another profile, e.g. 'Profile 1'
$WaitMinutes   = 25              # how long to wait for Admin to make the zip
# -------------------------------------------------------------------

$Base = 'C:\BlueCranes'
$Day = Get-Date -Format 'yyyy-MM-dd'
New-Item -ItemType Directory -Force -Path "$Base\Logs" | Out-Null
Start-Transcript -Path "$Base\Logs\backup-$Day.txt" -Append | Out-Null
try {
  # the Google Drive folder: G:\My Drive (or another drive letter), or My Drive in the user folder
  if (-not $BackupFolder) {
    $drive = @(Get-PSDrive -PSProvider FileSystem | ForEach-Object { Join-Path $_.Root 'My Drive' }) +
             @("$env:USERPROFILE\My Drive", "$env:USERPROFILE\Google Drive\My Drive", "$env:USERPROFILE\Google Drive") |
             Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if ($drive) { $BackupFolder = Join-Path $drive 'Blue Cranes backups' }
    else { $BackupFolder = "$Base\Backups"; Write-Host 'Google Drive not found (is Google Drive for desktop installed and signed in?) - saving in C:\BlueCranes\Backups instead.' }
  }
  New-Item -ItemType Directory -Force -Path $BackupFolder | Out-Null
  $Downloads = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path
  Write-Host "Backup folder: $BackupFolder   Downloads: $Downloads"
  $Start = Get-Date

  if (-not $NoChrome) {
    Write-Host 'Opening Admin (daily backup) in Chrome'
    $chromeArgs = @()
    if ($ChromeProfile) { $chromeArgs += "--profile-directory=`"$ChromeProfile`"" }
    $chromeArgs += $AdminUrl
    Start-Process 'chrome.exe' -ArgumentList $chromeArgs
    $deadline = $Start.AddMinutes($WaitMinutes)
    do {
      Start-Sleep -Seconds 10
      $done = Get-ChildItem -Path $Downloads -Filter 'BC-BACKUP_DONE_*.txt' -ErrorAction SilentlyContinue |
        Where-Object { $_.LastWriteTime -ge $Start.AddMinutes(-1) }
    } until ($done -or (Get-Date) -gt $deadline)
    if (-not $done) { Write-Host "Admin did not finish within $WaitMinutes minutes (is Chrome signed in to Admin?). Moving what is there." }
    Start-Sleep -Seconds 5
  }

  # move the zips (and the note) - a zip can still be locked for a moment, so try again for up to a minute
  $files = @(Get-ChildItem -Path $Downloads -Filter 'BC-BACKUP_*' -ErrorAction SilentlyContinue |
    Where-Object { $_.Extension -in '.zip', '.txt' } | Sort-Object Name)
  if ($files.Count -eq 0) { Write-Host 'Nothing to move.' }
  foreach ($f in $files) {
    if ($f.Extension -eq '.txt') { Write-Host (Get-Content -LiteralPath $f.FullName -Raw) }
    $dest = if ($f.Extension -eq '.txt') { "$Base\Logs\" } else { "$BackupFolder\" }
    $moved = $false
    for ($i = 0; $i -lt 30 -and -not $moved; $i++) {
      try { Move-Item -Force -LiteralPath $f.FullName -Destination $dest -ErrorAction Stop; $moved = $true }
      catch { Start-Sleep -Seconds 2 }
    }
    if ($moved) { Write-Host "Moved $($f.Name) -> $dest" } else { Write-Host "Could not move $($f.Name) out of Downloads" }
  }
  Write-Host 'Finished.'
}
catch { Write-Host "ERROR: $_" }
finally { Stop-Transcript | Out-Null }

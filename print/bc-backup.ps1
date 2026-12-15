# Blue Cranes - daily backup (runs at 05:45, before the 6am print run)
# Every Friday (or when the last one is a week old) Admin also makes the FULL backup: BC-FULL-BACKUP_<date>.zip = all the app's data.
# The Admin window opens minimised in its OWN Chrome window and is closed again when the backup is done. Only a window that was not open before the
# backup started, and whose title starts with "BC Backup", is ever minimised or closed - the office's own Chrome windows and tabs are never touched (15 Dec 2026).
# Opens Admin with ?backup=auto. Admin saves the jobs since the last daily backup (normally yesterday's; can be switched off in Admin) as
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

  # finds the backup's own window by its title, to minimise it and close it afterwards
  Add-Type -TypeDefinition @'
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class BcWin {
  public delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  public static IntPtr[] All() {
    List<IntPtr> found = new List<IntPtr>();
    EnumWindows(delegate (IntPtr h, IntPtr p) { if (IsWindowVisible(h)) found.Add(h); return true; }, IntPtr.Zero);
    return found.ToArray();
  }
  public static IntPtr[] Find(string start) {
    List<IntPtr> found = new List<IntPtr>();
    EnumWindows(delegate (IntPtr h, IntPtr p) { if (IsWindowVisible(h)) { StringBuilder sb = new StringBuilder(512); GetWindowText(h, sb, 512);
      if (sb.ToString().StartsWith(start)) found.Add(h); } return true; }, IntPtr.Zero);
    return found.ToArray();
  }
}
'@ -ErrorAction SilentlyContinue

  if (-not $NoChrome) {
    Write-Host 'Opening Admin (backup) in Chrome, minimised'
    # keep working at full speed while minimised (these only count when Chrome was not open yet)
    # --new-window: the backup gets its own window (without it Chrome adds a tab to the window someone is working in)
    $chromeArgs = @('--new-window', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows')
    if ($ChromeProfile) { $chromeArgs += "--profile-directory=`"$ChromeProfile`"" }
    $chromeArgs += $AdminUrl
    # every window open before the backup starts: these are never minimised or closed
    $before = @(); try { $before = @([BcWin]::All() | ForEach-Object { $_.ToInt64() }) } catch {}
    $ours = { param($h) $before -notcontains $h.ToInt64() }
    Start-Process 'chrome.exe' -ArgumentList $chromeArgs
    $deadline = $Start.AddMinutes($WaitMinutes)
    $minimised = $false
    do {
      for ($i = 0; $i -lt 10; $i++) {
        Start-Sleep -Seconds 1
        if (-not $minimised) { try { foreach ($h in [BcWin]::Find('BC Backup')) { if (& $ours $h) { [BcWin]::ShowWindowAsync($h, 7) | Out-Null; $minimised = $true } } } catch {} }
      }
      $done = Get-ChildItem -Path $Downloads -Filter 'BC-BACKUP_DONE_*.txt' -ErrorAction SilentlyContinue |
        Where-Object { $_.LastWriteTime -ge $Start.AddMinutes(-1) }
    } until ($done -or (Get-Date) -gt $deadline)
    if (-not $done) { Write-Host "Admin did not finish within $WaitMinutes minutes (is Chrome signed in to Admin?). Moving what is there." }
    Start-Sleep -Seconds 5
    # close the backup window: only a NEW window whose title starts with "BC Backup" (a backup tab inside a window that was already open is left open)
    try { foreach ($h in [BcWin]::Find('BC Backup')) {
        if (& $ours $h) { [BcWin]::PostMessage($h, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null; Write-Host 'Closed the backup window' }
        else { Write-Host 'The backup opened as a tab in a window that was already open - left it open (close that tab by hand)' } } }
    catch { Write-Host "Could not close the backup window: $_" }
  }

  # move the zips (and the note) - a zip can still be locked for a moment, so try again for up to a minute
  $files = @(Get-ChildItem -Path $Downloads -Filter 'BC-*' -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match '^BC-(FULL-)?BACKUP_' -and $_.Extension -in '.zip', '.txt' } | Sort-Object Name)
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

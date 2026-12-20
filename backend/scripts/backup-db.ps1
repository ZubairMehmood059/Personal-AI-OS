param(
  [Parameter(Mandatory=$true)][string]$DbUrl,
  [Parameter(Mandatory=$true)][string]$DbUser,
  [Parameter(Mandatory=$true)][string]$DbPassword,
  [Parameter(Mandatory=$true)][string]$OutputFile,
  [string]$PgBin = ""
)

$ErrorActionPreference = 'Stop'
$pgDump = if ($PgBin) { Join-Path $PgBin 'pg_dump.exe' } else { 'pg_dump' }
$dir = Split-Path -Parent $OutputFile
if ($dir -and !(Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }

$env:PGPASSWORD = $DbPassword
try {
  # Custom format is compressed and supports pg_restore.
  & $pgDump --dbname="$DbUrl" --username="$DbUser" --format=custom --no-owner --no-privileges --file="$OutputFile"
  if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE" }
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}

if (!(Test-Path $OutputFile)) { throw "Backup file was not created: $OutputFile" }
$size = (Get-Item $OutputFile).Length
if ($size -lt 1) { throw "Backup file is empty: $OutputFile" }
Write-Output "BACKUP_OK file=$OutputFile bytes=$size"

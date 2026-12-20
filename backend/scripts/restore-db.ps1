param(
  [Parameter(Mandatory=$true)][string]$DbUrl,
  [Parameter(Mandatory=$true)][string]$DbUser,
  [Parameter(Mandatory=$true)][string]$DbPassword,
  [Parameter(Mandatory=$true)][string]$InputFile,
  [string]$PgBin = "",
  [switch]$Clean
)

$ErrorActionPreference = 'Stop'
if (!(Test-Path $InputFile)) { throw "Backup file not found: $InputFile" }
$pgRestore = if ($PgBin) { Join-Path $PgBin 'pg_restore.exe' } else { 'pg_restore' }

$env:PGPASSWORD = $DbPassword
try {
  $args = @('--dbname', $DbUrl, '--username', $DbUser, '--no-owner', '--no-privileges')
  if ($Clean) { $args += @('--clean', '--if-exists') }
  $args += $InputFile
  & $pgRestore @args
  if ($LASTEXITCODE -ne 0) { throw "pg_restore failed with exit code $LASTEXITCODE" }
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
Write-Output "RESTORE_OK file=$InputFile"

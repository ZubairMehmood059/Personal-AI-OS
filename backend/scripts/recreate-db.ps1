param(
  [Parameter(Mandatory=$true)][string]$DbName,
  [Parameter(Mandatory=$true)][string]$DbHost,
  [Parameter(Mandatory=$true)][string]$DbPort,
  [Parameter(Mandatory=$true)][string]$DbUser,
  [Parameter(Mandatory=$true)][string]$DbPassword,
  [string]$PgBin = "",
  [string]$AdminDb = "postgres"
)

$ErrorActionPreference = 'Stop'
$psql = if ($PgBin) { Join-Path $PgBin 'psql.exe' } else { 'psql' }
$env:PGPASSWORD = $DbPassword
try {
  & $psql -h $DbHost -p $DbPort -U $DbUser -d $AdminDb -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"$DbName\";"
  if ($LASTEXITCODE -ne 0) { throw "drop database failed" }
  & $psql -h $DbHost -p $DbPort -U $DbUser -d $AdminDb -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"$DbName\" OWNER \"$DbUser\";"
  if ($LASTEXITCODE -ne 0) { throw "create database failed" }
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
Write-Output "DB_RECREATED name=$DbName"

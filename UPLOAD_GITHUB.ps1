# Importa o codigo original do ZIP no repositorio GitHub.
# Execute no PowerShell, na pasta onde esta o ZIP.
param(
    [string]$ZipPath = ".\roblox-ai-sandbox-development.zip",
    [string]$Repository = "https://github.com/5365370665926114/DigiteQualquerCoisa.git"
)
$ErrorActionPreference = "Stop"
$zipFull = (Resolve-Path $ZipPath).Path
$workspace = Join-Path $env:TEMP ("DigiteQualquerCoisa-upload-" + [guid]::NewGuid().ToString("N"))
$source = Join-Path $workspace "source"
$clone = Join-Path $workspace "repo"
New-Item -ItemType Directory -Path $source -Force | Out-Null
try {
    Expand-Archive -LiteralPath $zipFull -DestinationPath $source -Force
    git clone $Repository $clone
    if ($LASTEXITCODE -ne 0) { throw "Falha ao clonar; autentique GitHub no Git." }
    Get-ChildItem -LiteralPath $source -Force | ForEach-Object {
        if ($_.Name -notin @(".env", "node_modules", ".git", ".next", "dist", "build")) {
            Copy-Item -LiteralPath $_.FullName -Destination $clone -Recurse -Force
        }
    }
    Set-Location $clone
    $secrets = @(Get-ChildItem -Recurse -Force -File | Where-Object {
        $_.FullName -notmatch '[\\/](\.git|node_modules|\.next)[\\/]' -and
        $_.Name -match '^\.env($|\.)' -and $_.Name -ne ".env.example"
    })
    if ($secrets.Count -gt 0) { throw "Arquivos .env sensiveis identificados. Nao envie." }
    git add .
    if ($LASTEXITCODE -ne 0) { throw "Falha ao adicionar arquivos." }
    git status --short
    git commit -m "feat: importar codigo original Roblox e web"
    if ($LASTEXITCODE -ne 0) { throw "Nenhuma alteracao nova ou commit falhou." }
    git push origin HEAD:main
    if ($LASTEXITCODE -ne 0) { throw "Falha no push. Verifique autenticacao." }
    Write-Host "Upload concluido: https://github.com/5365370665926114/DigiteQualquerCoisa"
} finally {
    Set-Location $HOME
    Remove-Item -LiteralPath $workspace -Recurse -Force -ErrorAction SilentlyContinue
}

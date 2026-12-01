$ErrorActionPreference = "Stop"
$RepoZip = "https://github.com/bxfzzti/WiFidoctor/archive/refs/heads/main.zip"
$SkillName = "home-network-troubleshooter"
$TmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("wifidoctor_" + [System.Guid]::NewGuid().ToString("N"))

try {
    Write-Host "=== WiFidoctor Skill 安装器 (Windows) ===" -ForegroundColor Cyan
    Write-Host "1/2 正在下载最新 WiFidoctor Skill..."
    New-Item -ItemType Directory -Path $TmpDir -Force | Out-Null
    $ZipPath = Join-Path $TmpDir "repo.zip"
    Invoke-WebRequest -Uri $RepoZip -OutFile $ZipPath -UseBasicParsing

    $ExtractDir = Join-Path $TmpDir "extracted"
    Expand-Archive -Path $ZipPath -DestinationPath $ExtractDir -Force

    $SrcDir = Get-ChildItem -Path $ExtractDir -Directory | Select-Object -First 1 | ForEach-Object {
        Join-Path $_.FullName "skills\$SkillName"
    }
    if (-not (Test-Path $SrcDir)) {
        throw "未在压缩包中找到 skills\$SkillName"
    }

    Write-Host "2/2 正在安装到本地 Skill 目录..."
    $InstalledPaths = @()
    function Install-SkillTo([string]$TargetRoot) {
        New-Item -ItemType Directory -Path $TargetRoot -Force | Out-Null
        $Dest = Join-Path $TargetRoot $SkillName
        if (Test-Path $Dest) { Remove-Item -Path $Dest -Recurse -Force }
        Copy-Item -Path $SrcDir -Destination $Dest -Recurse -Force
        $script:InstalledPaths += $Dest
    }

    Install-SkillTo (Join-Path $HOME ".gemini\config\skills")
    if (Test-Path (Join-Path $HOME ".claude")) { Install-SkillTo (Join-Path $HOME ".claude\skills") }
    if (Test-Path (Join-Path $HOME ".codex"))  { Install-SkillTo (Join-Path $HOME ".codex\skills") }

    Write-Host ""
    Write-Host "✅ WiFidoctor Skill ($SkillName) 安装完成！" -ForegroundColor Green
    Write-Host "已安装到以下目录："
    foreach ($p in $InstalledPaths) { Write-Host "  - $p" }
    Write-Host ""
    Write-Host "【接下来怎么使用？】" -ForegroundColor Cyan
    Write-Host "  1. 打开你的 AI 工具（Antigravity / Claude Code / Codex），新开一个对话即可自动加载。"
    Write-Host "  2. 直接对 AI 发一句话即可开始排查："
    Write-Host "     帮我优化一下网速" -ForegroundColor Yellow
    Write-Host "     （或直接把你在 https://speedtest.dayai.vip 复制的测速结果粘贴发给 AI）"
} finally {
    if (Test-Path $TmpDir) { Remove-Item -Path $TmpDir -Recurse -Force -ErrorAction SilentlyContinue }
}

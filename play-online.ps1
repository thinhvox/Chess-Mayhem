# play-online.ps1 - Mo game ra internet tam thoi bang Cloudflare quick tunnel (mien phi, khong can tai khoan).
# Chay: powershell -ExecutionPolicy Bypass -File .\play-online.ps1
# Dung: nhan Enter trong cua so nay. Link het hieu luc, game tro lai chi chay tren may nay.
Set-Location $PSScriptRoot

$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) {
    Write-Host "Chua co cloudflared. Chay lenh nay, roi mo PowerShell moi va thu lai:"
    Write-Host "  winget install --id Cloudflare.cloudflared"
    exit 1
}
docker info *> $null
if ($LASTEXITCODE -ne 0) { Write-Host "Docker Desktop chua chay. Mo len roi thu lai."; exit 1 }

$log = Join-Path $env:TEMP "chess-tunnel.log"
if (Test-Path $log) { Remove-Item $log }
$proc = Start-Process $cf -ArgumentList "tunnel","--url","http://127.0.0.1:8080" -RedirectStandardError $log -PassThru -WindowStyle Hidden

try {
    Write-Host "Dang tao link..."
    $url = $null
    for ($i = 0; $i -lt 60 -and -not $url; $i++) {
        Start-Sleep -Seconds 1
        if (Test-Path $log) {
            $m = Select-String -Path $log -Pattern "https://[a-z0-9]+(-[a-z0-9]+)+\.trycloudflare\.com" | Select-Object -First 1
            if ($m) { $url = $m.Matches[0].Value }
        }
    }
    if (-not $url) { Write-Host "Khong tao duoc link. Xem log: $log"; exit 1 }

    $env:TUNNEL_ORIGIN = $url
    docker compose -f docker-compose.yml -f ops/tunnel.compose.yml up -d --build
    if ($LASTEXITCODE -ne 0) { Write-Host "Docker bao loi (xem o tren)."; exit 1 }

    Write-Host ""
    Write-Host "LINK CHOI (mo tren ca 2 may):  $url" -ForegroundColor Green
    Write-Host "Doi khoang 15-30 giay roi hay mo. Giu cua so nay mo trong luc choi."
    Read-Host "Choi xong thi nhan Enter de dong link"
}
finally {
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    docker compose up -d server
    Write-Host "Da dong link."
}

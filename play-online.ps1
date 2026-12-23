# play-online.ps1 - Mo game ra internet tam thoi bang Cloudflare quick tunnel (mien phi, khong can tai khoan).
# Cach chay: bam dup choi-online.cmd
# Dung: nhan Enter trong cua so nay. Link het hieu luc, game tro lai chi chay tren may nay.
# -Via ssh: dung localhost.run qua SSH co san cua Windows (choi-online-2.cmd), khi trycloudflare.com khong vao duoc.
# -Via tailscale: link co dinh qua Tailscale Funnel (choi-online-co-dinh.cmd). Can quyen Administrator.
param([ValidateSet("cloudflare", "ssh", "tailscale")][string]$Via = "cloudflare")
Set-Location $PSScriptRoot

$target = "http://127.0.0.1:8080"
$reuse = $false
if ($Via -eq "tailscale") {
    $exe = (Get-Command tailscale -ErrorAction SilentlyContinue).Source
    if (-not $exe) { $exe = Join-Path $env:ProgramFiles "Tailscale\tailscale.exe" }
    if (-not (Test-Path $exe)) { Write-Host "Chua cai Tailscale: https://tailscale.com/download"; exit 1 }
    $me = & $exe status --json 2>$null | Out-String | ConvertFrom-Json
    if (-not $me -or $me.BackendState -ne "Running") {
        Write-Host "Tailscale chua ket noi. Mo app Tailscale, dang nhap roi thu lai."
        exit 1
    }
    $fixed = "https://" + $me.Self.DNSName.TrimEnd(".")
    # Neu da co cua so khac dang chay "tailscale funnel 8080" thi dung luon, khong mo them.
    $reuse = ((& $exe funnel status 2>&1 | Out-String) -match "Funnel on")
    $process = "tailscale.exe"
    $mark = "*funnel*8080*"
    $arguments = "funnel","8080"
    $pattern = "https://[a-z0-9-]+\.[a-z0-9-]+\.ts\.net"
}
elseif ($Via -eq "ssh") {
    $exe = (Get-Command ssh -ErrorAction SilentlyContinue).Source
    if (-not $exe) {
        Write-Host "May chua co SSH. Vao Settings > System > Optional features, them 'OpenSSH Client' roi thu lai."
        exit 1
    }
    $process = "ssh.exe"
    $mark = "*nokey@localhost.run*"
    $arguments = "-T","-o","StrictHostKeyChecking=accept-new","-o","ServerAliveInterval=30","-o","ExitOnForwardFailure=yes","-R","80:127.0.0.1:8080","nokey@localhost.run"
    # Ten mien co the la xxx.lhr.life hoac xxx.app.lhr.life, co hay khong co https:// phia truoc.
    $pattern = "(?<![a-z0-9.-])[a-z0-9-]+(\.[a-z0-9-]+)*\.lhr\.(life|rocks)"
}
else {
    $exe = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
    if (-not $exe) {
        Write-Host "Chua co cloudflared. Chay lenh nay, roi mo PowerShell moi va thu lai:"
        Write-Host "  winget install --id Cloudflare.cloudflared"
        exit 1
    }
    $process = "cloudflared.exe"
    $mark = "*tunnel*--url*$target*"
    $arguments = "tunnel","--url",$target
    $pattern = "https://[a-z0-9]+(-[a-z0-9]+)+\.trycloudflare\.com"
}
docker info *> $null
if ($LASTEXITCODE -ne 0) { Write-Host "Docker Desktop chua chay. Mo len roi thu lai."; exit 1 }

# Dong tunnel cu cua chinh game nay (con sot lai khi cua so truoc bi tat bang nut X).
$old = @(Get-CimInstance Win32_Process -Filter "Name='$process'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like $mark })
if ($reuse) { $old = @() }
foreach ($p in $old) {
    Write-Host "Dong tunnel cu (PID $($p.ProcessId))..."
    Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
}

$script:proc = $null
$script:logs = @()

# Mo tunnel, tra ve link (hoac $null). Moi lan mot file log rieng, de khong bao gio doc nham link cu.
function Open-Tunnel {
    if ($reuse) { return $fixed }
    $log = Join-Path $env:TEMP ("chess-tunnel-{0}.log" -f (Get-Date -Format "yyyyMMdd-HHmmss-fff"))
    $script:logs = @($log, "$log.out")
    $script:proc = Start-Process $exe -ArgumentList $arguments -RedirectStandardError $log -RedirectStandardOutput "$log.out" -PassThru -WindowStyle Hidden
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 1
        $found = Get-Link
        if ($found) { return $found }
        if ($script:proc.HasExited) { break }
    }
    return $null
}
function Close-Tunnel {
    if ($script:proc) { Stop-Process -Id $script:proc.Id -Force -ErrorAction SilentlyContinue }
}
# Link moi nhat trong log (localhost.run co the doi link giua chung).
function Get-Link {
    if ($reuse) { return $fixed }
    $m = Select-String -Path $script:logs -Pattern $pattern -ErrorAction SilentlyContinue | Select-Object -Last 1
    if ($m) { return "https://" + ($m.Matches[0].Value -replace "^https://", "") }
    return $null
}
function Show-Log { if (-not $script:logs) { return }; Get-Content $script:logs -Tail 10 -ErrorAction SilentlyContinue | Where-Object { $_.Trim() } }
# Dung la game tra loi ({"ok":true}), khong phai trang bao loi cua dich vu tunnel.
function Test-Link([string]$link) {
    $more = @()
    if ($Via -eq "cloudflare") { $more = "--doh-url","https://1.1.1.1/dns-query" }
    $body = curl.exe -s -f --max-time 10 --ssl-no-revoke @more "$link/api/v1/healthz"
    return ("$body" -match '"ok"\s*:\s*true')
}
function Set-Origin([string]$link) {
    $env:TUNNEL_ORIGIN = $link
    docker compose -f docker-compose.yml -f ops/tunnel.compose.yml up -d --no-deps server *> $null
}
function Show-Link([string]$link) {
    Write-Host ""
    Write-Host "LINK CHOI (mo tren ca 2 may):  $link" -ForegroundColor Green
}
function Test-Enter {
    try { while ([Console]::KeyAvailable) { if ([Console]::ReadKey($true).Key -eq "Enter") { return $true } } } catch { }
    return $false
}

try {
    Write-Host "Dang tao link..."
    $url = Open-Tunnel
    if (-not $url) { Write-Host "Khong tao duoc link. Nhung dong cuoi cua log:"; Show-Log; exit 1 }

    $env:TUNNEL_ORIGIN = $url
    docker compose -f docker-compose.yml -f ops/tunnel.compose.yml up -d --build
    if ($LASTEXITCODE -ne 0) { Write-Host "Docker bao loi (xem o tren)."; exit 1 }

    Show-Link $url
    Write-Host "Khoan mo: dang kiem tra link..."
    Write-Host "Giu cua so nay mo trong luc choi. Choi xong thi nhan Enter de dong link."

    # Canh link cho toi khi nhan Enter: 2 giay xem log, 15 giay thu link mot lan.
    $state = "new"; $fails = 0; $next = Get-Date; $opened = Get-Date
    while (-not (Test-Enter)) {
        $latest = Get-Link
        if ($latest -and $latest -ne $url) {
            $url = $latest; $state = "new"; $fails = 0; $next = Get-Date; $opened = Get-Date
            Write-Host "Dich vu vua doi link. Link cu khong dung duoc nua." -ForegroundColor Yellow
            Set-Origin $url
            Show-Link $url
        }
        if ((Get-Date) -ge $next) {
            if (Test-Link $url) {
                if ($state -ne "ok") {
                    ipconfig /flushdns *> $null
                    Write-Host "$(Get-Date -Format HH:mm:ss) OK - link dang hoat dong, mo duoc." -ForegroundColor Green
                }
                $state = "ok"; $fails = 0; $next = (Get-Date).AddSeconds(15)
            }
            else {
                $fails++; $next = (Get-Date).AddSeconds(4)
                $slow = ((Get-Date) - $opened).TotalSeconds -gt 60
                if ($state -eq "ok" -and $fails -ge 2) {
                    $state = "lost"
                    Write-Host "$(Get-Date -Format HH:mm:ss) Link bi rot." -ForegroundColor Yellow
                }
                if ($state -eq "new" -and $slow) {
                    $state = "unknown"
                    Write-Host "Chua xac nhan duoc link sau 60 giay. Cu thu mo; neu khong duoc, chup cua so nay gui Claude:" -ForegroundColor Yellow
                    Show-Log
                }
            }
        }
        # SSH dut, hoac link da tung chay ma rot han: noi lai (se la link khac).
        if (($script:proc -and $script:proc.HasExited) -or ($Via -ne "tailscale" -and $state -eq "lost" -and $fails -ge 5)) {
            Write-Host "$(Get-Date -Format HH:mm:ss) Dang noi lai..." -ForegroundColor Yellow
            Show-Log
            Close-Tunnel
            $again = $null
            while (-not $again) {
                if (Test-Enter) { return }
                $again = Open-Tunnel
                if (-not $again) { Close-Tunnel; Write-Host "Chua noi lai duoc, thu lai sau 10 giay..."; Start-Sleep -Seconds 10 }
            }
            $url = $again; $state = "new"; $fails = 0; $next = Get-Date; $opened = Get-Date
            Set-Origin $url
            Show-Link $url
        }
        Start-Sleep -Seconds 2
    }
}
finally {
    Close-Tunnel
    docker compose up -d server
    Write-Host "Da dong link."
}

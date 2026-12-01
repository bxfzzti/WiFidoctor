<#
.SYNOPSIS
    Windows Home Network Segmented Diagnostic Script (v2.0)
.DESCRIPTION
    Read-only diagnostic tool checking physical link speed, Wi-Fi radio metrics,
    segmented ping latency/jitter, DNS, masked IPv6, and proxy/VPN state.
.EXAMPLE
    .\diagnose_win.ps1
    .\diagnose_win.ps1 -MainGW 192.168.31.1 -ChildIP 192.168.31.33 -NasIP 192.168.31.36
#>

param(
    [switch]$Quick,
    [string]$MainGW = "",
    [string]$ChildIP = "",
    [string]$NasIP = ""
)

$ErrorActionPreference = "SilentlyContinue"

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " Home Network Diagnostic Report (Win v2.0)" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Time (Local)     : $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
Write-Host "OS Version       : $([System.Environment]::OSVersion.VersionString)"

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " 1. Active Route & Interface" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

$defaultRoute = Get-NetRoute -DestinationPrefix "0.0.0.0/0" | Sort-Object RouteMetric, InterfaceMetric | Select-Object -First 1
$activeIfIndex = $defaultRoute.InterfaceIndex
$activeIfAlias = $defaultRoute.InterfaceAlias
if ([string]::IsNullOrWhiteSpace($MainGW)) {
    $MainGW = $defaultRoute.NextHop
}

Write-Host "Active Interface : $activeIfAlias (Index: $activeIfIndex)"
Write-Host "Default Gateway  : $MainGW"

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " 2. Physical Layer (Ethernet & Wi-Fi)" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

$linkWarn = $false
$adapters = Get-NetAdapter | Where-Object { $_.Status -eq "Up" }
foreach ($ad in $adapters) {
    $ip4 = (Get-NetIPAddress -InterfaceIndex $ad.ifIndex -AddressFamily IPv4 | Select-Object -First 1).IPAddress
    $primaryTag = if ($ad.ifIndex -eq $activeIfIndex) { " [PRIMARY]" } else { "" }
    Write-Host "--- $($ad.Name)$primaryTag ($($ad.InterfaceDescription)) ---"
    Write-Host "  IPv4       : $ip4"
    Write-Host "  LinkSpeed  : $($ad.LinkSpeed)"
    if ($ad.LinkSpeed -match "^100 Mbps$") {
        Write-Host "  [WARN] Negotiated at 100 Mbps! Check 4-wire flat/Cat5 cable or 100M port." -ForegroundColor Yellow
        $linkWarn = $true
    } elseif ($ad.LinkSpeed -match "Gbps") {
        Write-Host "  [OK] Gigabit+ physical link negotiated." -ForegroundColor Green
    }
}

$wlan = netsh wlan show interfaces 2>$null
if ($wlan -and ($wlan -match "State\s*:\s*connected|状态\s*:\s*已连接")) {
    Write-Host "--- Wi-Fi Radio Details ---"
    $wlan | Select-String -Pattern "Name|名称|Radio type|无线电类型|Channel|信道|Receive rate|接收速率|Transmit rate|传输速率|Signal|信号" | ForEach-Object {
        Write-Host "  $($_.Line.Trim())"
    }
}

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " 3. Segmented Ping (Idle Latency & Jitter)" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

$worstStatus = "OK"

function Invoke-SegmentedPing {
    param(
        [string]$Label,
        [string]$Target,
        [double]$WarnAvg,
        [double]$WarnStd
    )
    Write-Host "--- $Label ($Target) ---"
    $pinger = New-Object System.Net.NetworkInformation.Ping
    $rtts = @()
    $lost = 0
    for ($i = 0; $i -lt 15; $i++) {
        try {
            $reply = $pinger.Send($Target, 1500)
            if ($reply.Status -eq "Success") {
                $rtts += [double]$reply.RoundtripTime
            } else {
                $lost++
            }
        } catch {
            $lost++
        }
        Start-Sleep -Milliseconds 150
    }
    $lossPct = [math]::Round(($lost / 15.0) * 100, 1)
    if ($rtts.Count -eq 0) {
        Write-Host "  [FAIL] Ping unreachable ($Target), 100% packet loss." -ForegroundColor Red
        $script:worstStatus = "FAIL"
        return
    }
    $avg = [math]::Round(($rtts | Measure-Object -Average).Average, 2)
    $min = [math]::Round(($rtts | Measure-Object -Minimum).Minimum, 2)
    $max = [math]::Round(($rtts | Measure-Object -Maximum).Maximum, 2)
    $variance = ($rtts | ForEach-Object { [math]::Pow($_ - $avg, 2) } | Measure-Object -Average).Average
    $std = [math]::Round([math]::Sqrt($variance), 2)

    Write-Host "  Packets: 15, Lost: $lost ($lossPct%)"
    Write-Host "  RTT min/avg/max/jitter = $min / $avg / $max / $std ms"

    if ($lossPct -ge 5 -or $avg -ge ($WarnAvg * 3) -or $std -ge ($WarnStd * 3)) {
        Write-Host "  [RED] Severe latency, jitter, or packet loss detected!" -ForegroundColor Red
        $script:worstStatus = "RED"
    } elseif ($lossPct -gt 0 -or $avg -gt $WarnAvg -or $std -gt $WarnStd) {
        Write-Host "  [WARN] Elevated latency/jitter (above ${WarnAvg}ms avg or ${WarnStd}ms jitter)." -ForegroundColor Yellow
        if ($script:worstStatus -eq "OK") { $script:worstStatus = "WARN" }
    } else {
        Write-Host "  [OK] Healthy segment." -ForegroundColor Green
    }
}

if (-not [string]::IsNullOrWhiteSpace($ChildIP)) { Invoke-SegmentedPing "Segment 1A: Child Router" $ChildIP 3 1.5 }
if (-not [string]::IsNullOrWhiteSpace($NasIP))   { Invoke-SegmentedPing "Segment 1B: Local NAS" $NasIP 3 1.5 }
if (-not [string]::IsNullOrWhiteSpace($MainGW))  { Invoke-SegmentedPing "Segment 2: Main Router / Gateway" $MainGW 5 2.5 }
Invoke-SegmentedPing "Segment 3: Public DNS (AliDNS)" "223.5.5.5" 35 10

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " 4. DNS, IPv6, Proxy & VPN (Privacy-Safe)" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

if ($activeIfIndex) {
    $dnsServers = (Get-DnsClientServerAddress -InterfaceIndex $activeIfIndex -AddressFamily IPv4).ServerAddresses
    Write-Host "DNS Servers      : $($dnsServers -join ', ')"

    $v6List = Get-NetIPAddress -InterfaceIndex $activeIfIndex -AddressFamily IPv6 | Where-Object {
        $_.IPAddress -notmatch "^fe80:" -and $_.IPAddress -notmatch "^fd" -and $_.IPAddress -notmatch "^fc"
    }
    if ($v6List) {
        foreach ($v6 in $v6List) {
            $parts = $v6.IPAddress.Split(":")
            $prefix = ($parts[0..([math]::Min(3, $parts.Length - 1))] -join ":")
            Write-Host "Global IPv6      : ${prefix}:xxxx:xxxx:xxxx:xxxx (masked)"
        }
    } else {
        Write-Host "Global IPv6      : None on primary interface"
    }
}

$proxyReg = Get-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings"
Write-Host "System Proxy     : Enable=$($proxyReg.ProxyEnable), Server=$($proxyReg.ProxyServer)"
Write-Host "Proxy Bypass     : $($proxyReg.ProxyOverride)"

$vpnAdapters = Get-NetAdapter | Where-Object { $_.InterfaceDescription -match "TUN|TAP|WireGuard|Tailscale|Clash|Mihomo|v2ray|OpenVPN" -and $_.Status -eq "Up" }
if ($vpnAdapters) {
    Write-Host "Active VPN/TUN   : $(($vpnAdapters | ForEach-Object { $_.Name }) -join ', ')"
} else {
    Write-Host "Active VPN/TUN   : None detected"
}

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " Summary Ready for AI Diagnosis" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Active Interface : $activeIfAlias | Gateway: $MainGW"
Write-Host "Physical Link    : $(if ($linkWarn) { 'WARN (100 Mbps detected)' } else { 'OK / Check Wi-Fi rate' })"
Write-Host "Segmented Ping   : $worstStatus"
Write-Host "Privacy Notice   : Global IPv6 suffixes masked; no credentials collected."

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

$pingCount = if ($Quick) { 4 } else { 15 }

$script:gwPingStatus = "UNKNOWN"
$script:pubPingStatus = "OK"

function Invoke-SegmentedPing {
    param(
        [string]$Label,
        [string]$Target,
        [double]$WarnAvg,
        [double]$WarnStd,
        [string]$Role = "other"
    )
    Write-Host "--- $Label ($Target) ---"
    $pinger = New-Object System.Net.NetworkInformation.Ping
    $rtts = @()
    $lost = 0
    for ($i = 0; $i -lt $pingCount; $i++) {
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
    $lossPct = [math]::Round(($lost / [double]$pingCount) * 100, 1)
    if ($rtts.Count -eq 0) {
        Write-Host "  [FAIL] Ping unreachable ($Target), 100% packet loss." -ForegroundColor Red
        $script:worstStatus = "FAIL"
        if ($Role -eq "gw") { $script:gwPingStatus = "RED" }
        if ($Role -eq "pub") { $script:pubPingStatus = "RED" }
        return
    }
    $avg = [math]::Round(($rtts | Measure-Object -Average).Average, 2)
    $min = [math]::Round(($rtts | Measure-Object -Minimum).Minimum, 2)
    $max = [math]::Round(($rtts | Measure-Object -Maximum).Maximum, 2)
    $variance = ($rtts | ForEach-Object { [math]::Pow($_ - $avg, 2) } | Measure-Object -Average).Average
    $std = [math]::Round([math]::Sqrt($variance), 2)

    Write-Host "  Packets: $pingCount, Lost: $lost ($lossPct%)"
    Write-Host "  RTT min/avg/max/jitter = $min / $avg / $max / $std ms"

    $segState = "OK"
    if ($lossPct -ge 5 -or $avg -ge ($WarnAvg * 3) -or $std -ge ($WarnStd * 3)) {
        Write-Host "  [RED] Severe latency, jitter, or packet loss detected!" -ForegroundColor Red
        $script:worstStatus = "RED"
        $segState = "RED"
    } elseif ($lossPct -gt 0 -or $avg -gt $WarnAvg -or $std -gt $WarnStd) {
        Write-Host "  [WARN] Elevated latency/jitter (above ${WarnAvg}ms avg or ${WarnStd}ms jitter)." -ForegroundColor Yellow
        if ($script:worstStatus -eq "OK") { $script:worstStatus = "WARN" }
        $segState = "WARN"
    } else {
        Write-Host "  [OK] Healthy segment." -ForegroundColor Green
    }
    if ($Role -eq "gw") { $script:gwPingStatus = $segState }
    if ($Role -eq "pub") { $script:pubPingStatus = $segState }
}

if (-not [string]::IsNullOrWhiteSpace($ChildIP)) { Invoke-SegmentedPing "Segment 1A: Child Router" $ChildIP 3 1.5 "other" }
if (-not [string]::IsNullOrWhiteSpace($NasIP))   { Invoke-SegmentedPing "Segment 1B: Local NAS" $NasIP 3 1.5 "other" }
if (-not [string]::IsNullOrWhiteSpace($MainGW))  { Invoke-SegmentedPing "Segment 2: Main Router / Gateway" $MainGW 5 2.5 "gw" }
Invoke-SegmentedPing "Segment 3: Public DNS (AliDNS)" "223.5.5.5" 35 10 "pub"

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

$hasProxyOrVpn = ($proxyReg.ProxyEnable -eq 1) -or ($null -ne $vpnAdapters -and $vpnAdapters.Count -gt 0)

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " 5. 自动体检结论与下一步建议" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
$phyLight = if ($linkWarn) { "[RED] 检测到 100 Mbps 百兆协商，网速将被锁死在 ~94 Mbps" } else { "[GREEN] 物理链路正常 ($activeIfAlias)" }
$gwLight = switch ($script:gwPingStatus) {
    "RED" { "[RED] 到网关延迟/抖动严重，瓶颈在家里 Wi-Fi 或 Mesh 回程" }
    "WARN" { "[WARN] 到网关有轻度波动，留意 Wi-Fi 频段或跨房衰减" }
    "UNKNOWN" { "[WARN] 未识别直连网关（可能被 VPN/TUN 接管）" }
    default { "[GREEN] 到主路由网关稳定 ($MainGW)" }
}
$pubLight = if ($script:pubPingStatus -eq "RED") {
    "[RED] 公网出口丢包或高延迟，查宽带/光猫/代理节点"
} elseif ($hasProxyOrVpn) {
    "[WARN] 公网可通，但系统代理或 VPN 隧道已开启，注意分流绕路"
} else {
    "[GREEN] 公网出口连通稳定"
}

Write-Host "物理层（网线/网卡）：$phyLight"
Write-Host "局域网网关（路由/Mesh）：$gwLight"
Write-Host "公网出口与代理：$pubLight"
Write-Host ""
Write-Host "【白话诊断】" -ForegroundColor Yellow
if ($linkWarn) {
    Write-Host "  真凶大概率在 4 芯网线或光猫/路由器百兆口（协商 100 Mbps）。"
} elseif ($script:gwPingStatus -eq "RED") {
    Write-Host "  真凶在家里 Wi-Fi 或 Mesh 无线回程（本机到路由器这段已经高抖动/丢包）。"
} elseif ($script:pubPingStatus -eq "RED") {
    Write-Host "  局域网内段正常，瓶颈在公网出口、代理节点或后台上传占满上行。"
} elseif ($hasProxyOrVpn) {
    Write-Host "  基础连通健康；若特定软件或 NAS 卡顿，重点排查代理是否开启全局或未绕过 192.168.0.0/16。"
} else {
    Write-Host "  电脑端基础链路健康；若手机或卧室卡顿，请用卡顿设备测速对比。"
}

Write-Host ""
Write-Host "【建议下一步】" -ForegroundColor Green
if ($linkWarn) {
    Write-Host "  1. 先做这一项：检查网线是否为 8 芯六类线并插在光猫/路由器千兆口，换线后重跑本脚本验收。"
} elseif ($script:gwPingStatus -eq "RED" -or $script:gwPingStatus -eq "WARN") {
    Write-Host "  1. 先做这一项：检查 Wi-Fi 是否连在 2.4GHz、靠近主路由或插网线复测一次对比。"
} elseif ($hasProxyOrVpn) {
    Write-Host "  1. 先做这一项：确认代理为绕过大陆与局域网模式（非全局），或关闭代理后复测。"
} else {
    Write-Host "  1. 先做这一项：打开 https://speedtest.dayai.vip 用卡顿设备测一次真实上下行与抖动。"
}
Write-Host "  2. 用 AI 深度排障：把完整输出复制发给 AI；或运行下方命令安装 WiFidoctor Skill（home-network-troubleshooter），由 AI 带你逐段定位："
Write-Host "     irm https://speedtest.dayai.vip/install.ps1 | iex"
Write-Host "     (GitHub: https://github.com/bxfzzti/WiFidoctor)"
Write-Host "Privacy Notice   : Global IPv6 suffixes masked; no credentials collected."

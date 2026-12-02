<#
.SYNOPSIS
    Windows Home Network Segmented Diagnostic Script (v2.1)
.DESCRIPTION
    Read-only diagnostic tool checking physical link speed, Wi-Fi radio metrics,
    enterprise Wi-Fi detection, segmented ping latency/jitter, DNS latency comparison,
    background traffic snapshot, real IPv6 reachability, MTU blackhole, 4-hop traceroute,
    and proxy/VPN state.
.EXAMPLE
    .\diagnose_win.ps1
    .\diagnose_win.ps1 -Quick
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
Write-Host " WiFidoctor Home Network Report (Win v2.1)" -ForegroundColor Cyan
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
$corpWifi = $false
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
    $wlan | Select-String -Pattern "Name|名称|Radio type|无线电类型|Authentication|身份验证|Channel|信道|Receive rate|接收速率|Transmit rate|传输速率|Signal|信号" | ForEach-Object {
        Write-Host "  $($_.Line.Trim())"
    }
    if ($wlan -match "Enterprise|802\.1X") {
        $corpWifi = $true
        Write-Host "  [INFO] Enterprise/802.1X Wi-Fi detected: skip home modem/router tips; focus on DNS, proxy, IPv6, and local upload." -ForegroundColor Cyan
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
$script:pubReachable = $false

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
    if ($Role -eq "pub") { $script:pubReachable = $true }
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
Write-Host " 4. DNS Latency & Configuration" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

$dnsStatus = "OK"
$dnsSummary = "Healthy"
if ($activeIfIndex) {
    $dnsServers = (Get-DnsClientServerAddress -InterfaceIndex $activeIfIndex -AddressFamily IPv4).ServerAddresses
    Write-Host "DNS Servers      : $($dnsServers -join ', ')"
}

$sysDnsOk = $false
$sysDnsMs = 0
$aliDnsOk = $false
$aliDnsMs = 0
try {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $resSys = Resolve-DnsName -Name "www.baidu.com" -Type A -DnsOnly -ErrorAction Stop
    $sw.Stop()
    if ($resSys) {
        $sysDnsOk = $true
        $sysDnsMs = [int][math]::Round($sw.Elapsed.TotalMilliseconds)
    }
} catch {}
try {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $resAli = Resolve-DnsName -Name "www.baidu.com" -Type A -Server "223.5.5.5" -DnsOnly -ErrorAction Stop
    $sw.Stop()
    if ($resAli) {
        $aliDnsOk = $true
        $aliDnsMs = [int][math]::Round($sw.Elapsed.TotalMilliseconds)
    }
} catch {}

$sysText = if ($sysDnsOk) { "${sysDnsMs} ms" } else { "FAILED" }
$aliText = if ($aliDnsOk) { "${aliDnsMs} ms" } else { "FAILED" }
Write-Host "DNS Resolve Time : System=$sysText vs 223.5.5.5=$aliText"
if (-not $sysDnsOk -and $aliDnsOk) {
    $dnsStatus = "RED"
    $dnsSummary = "System DNS failed while 223.5.5.5 succeeded (${aliDnsMs} ms)"
    Write-Host "  [RED] $dnsSummary" -ForegroundColor Red
} elseif ($sysDnsOk -and $aliDnsOk) {
    $diff = $sysDnsMs - $aliDnsMs
    if ($diff -gt 200 -or $sysDnsMs -ge 300) {
        $dnsStatus = "RED"
        $dnsSummary = "System DNS slow (${sysDnsMs} ms vs 223.5.5.5 ${aliDnsMs} ms, +${diff} ms)"
        Write-Host "  [RED] $dnsSummary" -ForegroundColor Red
    } elseif ($diff -gt 100) {
        $dnsStatus = "WARN"
        $dnsSummary = "System DNS elevated (${sysDnsMs} ms vs 223.5.5.5 ${aliDnsMs} ms, +${diff} ms)"
        Write-Host "  [WARN] $dnsSummary" -ForegroundColor Yellow
    } else {
        $dnsSummary = "OK (${sysDnsMs} ms vs 223.5.5.5 ${aliDnsMs} ms)"
    }
}

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " 5. Proxy, VPN & Background Traffic (1s)" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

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

$bgTxHigh = $false
$bgRxMbps = 0.0
$bgTxMbps = 0.0
if ($activeIfAlias) {
    $st1 = Get-NetAdapterStatistics -Name $activeIfAlias 2>$null
    Start-Sleep -Seconds 1
    $st2 = Get-NetAdapterStatistics -Name $activeIfAlias 2>$null
    if ($st1 -and $st2) {
        $dRx = [math]::Max(0, [double]($st2.ReceivedBytes - $st1.ReceivedBytes))
        $dTx = [math]::Max(0, [double]($st2.SentBytes - $st1.SentBytes))
        $bgRxMbps = [math]::Round(($dRx * 8.0) / 1000000.0, 2)
        $bgTxMbps = [math]::Round(($dTx * 8.0) / 1000000.0, 2)
        Write-Host "Background Rate  : $activeIfAlias RX=${bgRxMbps} Mbps, TX=${bgTxMbps} Mbps"
        if ($bgTxMbps -ge 1.5) {
            $bgTxHigh = $true
            Write-Host "  [WARN] High background upload detected (${bgTxMbps} Mbps) — may saturate home uplink & trigger Bufferbloat!" -ForegroundColor Yellow
        }
    }
}

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " 6. IPv6 Reachability, MTU & 4-Hop Trace" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

$ipv6Status = "NONE"
$ipv6Blackhole = $false
if ($activeIfIndex) {
    $v6List = Get-NetIPAddress -InterfaceIndex $activeIfIndex -AddressFamily IPv6 | Where-Object {
        $_.IPAddress -notmatch "^fe80:" -and $_.IPAddress -notmatch "^fd" -and $_.IPAddress -notmatch "^fc"
    }
    if ($v6List) {
        foreach ($v6 in $v6List) {
            $parts = $v6.IPAddress.Split(":")
            $prefix = ($parts[0..([math]::Min(3, $parts.Length - 1))] -join ":")
            Write-Host "Global IPv6      : ${prefix}:xxxx:xxxx:xxxx:xxxx (masked)"
        }
        $v6Ping = New-Object System.Net.NetworkInformation.Ping
        $v6Ok = 0
        for ($i = 0; $i -lt 3; $i++) {
            try {
                $r6 = $v6Ping.Send("2400:3200::1", 1000)
                if ($r6.Status -eq "Success") { $v6Ok++ }
            } catch {}
        }
        if ($v6Ok -gt 0) {
            $ipv6Status = "OK"
            Write-Host "IPv6 Connectivity: [OK] 2400:3200::1 reachable ($v6Ok/3)" -ForegroundColor Green
        } else {
            $ipv6Status = "BLACKHOLE"
            $ipv6Blackhole = $true
            Write-Host "IPv6 Connectivity: [RED] IPv6 Blackhole! Global IPv6 exists but 2400:3200::1 unreachable." -ForegroundColor Red
        }
    } else {
        Write-Host "Global IPv6      : None on primary interface"
    }
}

$mtuStatus = "OK"
$mtuBlackhole = $false
if ($script:pubReachable) {
    $mtuPinger = New-Object System.Net.NetworkInformation.Ping
    $mtuOpts = New-Object System.Net.NetworkInformation.PingOptions(128, $true)
    $buf1464 = New-Object byte[] 1464
    $buf1400 = New-Object byte[] 1400
    $ok1464 = $false
    $ok1400 = $false
    for ($i = 0; $i -lt 2; $i++) {
        try { if (($mtuPinger.Send("223.5.5.5", 1000, $buf1464, $mtuOpts)).Status -eq "Success") { $ok1464 = $true } } catch {}
    }
    if ($ok1464) {
        Write-Host "MTU Probe        : [OK] DF 1464B + 28B = 1492B passed to 223.5.5.5" -ForegroundColor Green
    } else {
        for ($i = 0; $i -lt 2; $i++) {
            try { if (($mtuPinger.Send("223.5.5.5", 1000, $buf1400, $mtuOpts)).Status -eq "Success") { $ok1400 = $true } } catch {}
        }
        if ($ok1400) {
            $mtuStatus = "BLACKHOLE"
            $mtuBlackhole = $true
            Write-Host "MTU Probe        : [RED] MTU Blackhole (DF 1464B failed, 1400B passed)!" -ForegroundColor Red
        } else {
            $mtuStatus = "WARN"
            Write-Host "MTU Probe        : [WARN] Large DF ICMP (1464B/1400B) dropped." -ForegroundColor Yellow
        }
    }
}

$natState = "UNKNOWN"
$rfc1918Hops = @()
$cgnatSeen = $false
$nonPrivHops = 0
$trOut = tracert -d -h 4 -w 800 223.5.5.5 2>$null
if ($trOut) {
    Write-Host "--- First 4 Hops Traceroute (223.5.5.5) ---"
    foreach ($line in $trOut) {
        if ($line -match "^\s*(\d+)\s+.*\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b") {
            $hopNum = $matches[1]
            $ip = $matches[2]
            if ($ip -eq "223.5.5.5" -and $hopNum -eq $null) { continue }
            $o = $ip.Split(".") | ForEach-Object { [int]$_ }
            if ($o[0] -eq 10 -or ($o[0] -eq 192 -and $o[1] -eq 168) -or ($o[0] -eq 172 -and $o[1] -ge 16 -and $o[1] -le 31)) {
                if ($rfc1918Hops -notcontains $ip) { $rfc1918Hops += $ip }
                Write-Host "  Hop ${hopNum}: $ip (Private)"
            } elseif ($o[0] -eq 100 -and $o[1] -ge 64 -and $o[1] -le 127) {
                $cgnatSeen = $true
                $nonPrivHops++
                Write-Host "  Hop ${hopNum}: $ip (ISP CGNAT)"
            } else {
                $nonPrivHops++
                Write-Host "  Hop ${hopNum}: $($o[0]).$($o[1]).$($o[2]).xxx (Public)"
            }
        } elseif ($line -match "^\s*(\d+)\s+\*\s+\*\s+\*") {
            Write-Host "  $($line.Trim())"
        }
    }
    if ($rfc1918Hops.Count -ge 2) {
        $natState = "DOUBLE_NAT"
        Write-Host "  [WARN] Suspected Double NAT ($($rfc1918Hops.Count) private hops) — modem likely NOT bridged; do NOT switch router to PPPoE." -ForegroundColor Yellow
    } elseif ($rfc1918Hops.Count -eq 1 -and $nonPrivHops -ge 1) {
        $natState = "SINGLE_NAT"
        Write-Host "  [OK] Single NAT path detected." -ForegroundColor Green
    } else {
        $natState = "HIDDEN"
    }
    if ($cgnatSeen) {
        Write-Host "  [INFO] Carrier CGNAT (100.64.x.x) detected."
    }
}

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " 7. 自动体检结论与下一步建议" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
$phyLight = if ($linkWarn) { "[RED] 检测到 100 Mbps 百兆协商，网速将被锁死在 ~94 Mbps" } elseif ($corpWifi) { "[CORP] 企业/802.1X Wi-Fi ($activeIfAlias)，免改家用光猫/路由建议" } else { "[GREEN] 物理链路正常 ($activeIfAlias)" }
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
Write-Host "DNS 解析（对比 223.5.5.5）：[$dnsStatus] $dnsSummary"
Write-Host "本机后台流量：下行 $bgRxMbps / 上行 $bgTxMbps Mbps$(if ($bgTxHigh) { ' (WARN: 后台持续上传)' } else { '' })"
Write-Host "IPv6 / MTU / NAT：IPv6=$ipv6Status | MTU=$mtuStatus | NAT=$natState"
Write-Host ""
Write-Host "【白话诊断】" -ForegroundColor Yellow
if ($linkWarn) {
    Write-Host "  真凶大概率在 4 芯网线或光猫/路由器百兆口（协商 100 Mbps）。"
} elseif ($corpWifi) {
    Write-Host "  当前处于企业或受控 Wi-Fi 环境，重点检查 DNS、代理分流、IPv6 黑洞与本机上传，免给家用光猫/路由修改建议。"
} elseif ($ipv6Blackhole) {
    Write-Host "  发现 IPv6 黑洞：拿到公网 IPv6 地址但外网不通，浏览器会先等 IPv6 超时再回退 IPv4。"
} elseif ($dnsStatus -eq "RED") {
    Write-Host "  瓶颈在 DNS 解析过慢（$dnsSummary），表现为测速满速但打开网页/App 先转圈。"
} elseif ($mtuBlackhole) {
    Write-Host "  发现 MTU 黑洞（1464B 不通但 1400B 可通），常见于 PPPoE/VPN 未钳制 MSS。"
} elseif ($bgTxHigh) {
    Write-Host "  本机正在后台持续上传（$bgTxMbps Mbps），可能占满家用上行造成延迟飙升。"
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
} elseif ($corpWifi) {
    Write-Host "  1. 先做这一项：保持无线设置不动，优先核对系统代理、DNS（$dnsSummary）或关闭无效 IPv6。"
} elseif ($ipv6Blackhole) {
    Write-Host "  1. 先做这一项：在网卡属性中临时取消勾选「Internet 协议版本 6 (TCP/IPv6)」后复测网页加载速度。"
} elseif ($dnsStatus -eq "RED") {
    Write-Host "  1. 先做这一项：将网卡 IPv4 DNS 临时设为 223.5.5.5，测试网页是否秒开。"
} elseif ($mtuBlackhole) {
    Write-Host "  1. 先做这一项：检查 VPN 客户端或路由器 PPPoE MTU（设为 1480/1492 并开启 MSS 钳制）。"
} elseif ($bgTxHigh) {
    Write-Host "  1. 先做这一项：在「任务管理器 -> 性能/进程」暂停正在高上传的网盘/同步/更新进程后复测。"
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
Write-Host "Privacy Notice   : Global IPv6 and public traceroute suffixes masked; no credentials collected."

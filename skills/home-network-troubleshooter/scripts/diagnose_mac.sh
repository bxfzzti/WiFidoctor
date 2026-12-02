#!/usr/bin/env bash
# 用法：./diagnose_mac.sh [--quick] [--speed] [主路由IPv4] [子路由IPv4] [NAS IPv4]

set -u

QUICK=0
FORCE_SPEED=0
PING_COUNT=10
PING_TIMEOUT=6

while [ "$#" -gt 0 ]; do
  case "$1" in
    --quick)
      QUICK=1
      PING_COUNT=4
      PING_TIMEOUT=3
      shift
      ;;
    --speed)
      FORCE_SPEED=1
      shift
      ;;
    --)
      shift
      break
      ;;
    -*)
      echo "未知参数: $1" >&2
      exit 2
      ;;
    *)
      break
      ;;
  esac
done

MAIN_GW="${1:-}"
CHILD_IP="${2:-}"
NAS_IP="${3:-}"

route_field() {
  awk -v field="$1:" '$1 == field {print $2; exit}'
}

run_with_timeout() {
  local secs="$1"
  shift
  if command -v perl >/dev/null 2>&1; then
    perl -e 'my $t=shift @ARGV; alarm $t; exec @ARGV or exit 127;' "$secs" "$@"
  else
    "$@"
  fi
}

mask_ipv6() {
  local addr="$1"
  local prefix
  prefix=$(echo "$addr" | cut -d':' -f1-4)
  echo "${prefix}:xxxx:xxxx:xxxx:xxxx"
}

DEFAULT_INFO=$(route -n get -inet default 2>/dev/null || true)
ACTIVE_IF=$(route_field interface <<< "$DEFAULT_INFO")
if [ -z "$MAIN_GW" ]; then
  case "$ACTIVE_IF" in
    en*|bridge*) MAIN_GW=$(route_field gateway <<< "$DEFAULT_INFO") ;;
  esac
fi

echo "=== 1. 默认 IPv4 路由 ==="
echo "出口接口：${ACTIVE_IF:-未知}"
echo "局域网网关：${MAIN_GW:-未识别，可手动指定主路由 IPv4 地址}"

echo
echo "=== 2. 网卡状态和链路协商 ==="
LINK_CAP_100=0
CORP_WIFI=0
WIFI_RSSI=""
AWDL_UP=0
HW_PORTS=$(networksetup -listallhardwareports 2>/dev/null || true)
WIFI_IF=$(awk -F ': ' '/^Hardware Port: (Wi-Fi|AirPort)$/ {getline; print $2; exit}' <<< "$HW_PORTS")
if [ -n "$ACTIVE_IF" ]; then
  echo "--- $ACTIVE_IF ---"
  ACTIVE_INFO=$(ifconfig "$ACTIVE_IF" 2>/dev/null | awk '/inet |media:|status:/')
  printf '%s\n' "$ACTIVE_INFO"
  if grep -q "100baseTX" <<< "$ACTIVE_INFO"; then
    LINK_CAP_100=1
    echo "⚠️ 检测到百兆协商 (100baseTX)：速度会被限制在 ~94 Mbps，请优先排查 4 芯网线、百兆端口或水晶头。"
  fi
fi

if [ -n "$WIFI_IF" ]; then
  WIFI_STATUS=$(ifconfig "$WIFI_IF" 2>/dev/null | awk '/inet |media:|status:/')
  if [ "$WIFI_IF" != "$ACTIVE_IF" ]; then
    printf '%s\n' "--- $WIFI_IF ---" "$WIFI_STATUS"
  fi
  if grep -q "status: active" <<< "$WIFI_STATUS"; then
    WIFI_INFO=$(system_profiler SPAirPortDataType 2>/dev/null | grep -A 14 "Current Network Information" | head -n 15 || true)
    if [ -n "$WIFI_INFO" ]; then
      printf '%s\n' "$WIFI_INFO"
      WIFI_RSSI=$(awk -F': ' '/Signal \/ Noise:/ {split($2,a," "); gsub(/[^0-9-]/,"",a[1]); print a[1]; exit}' <<< "$WIFI_INFO")
      if grep -qiE "Enterprise|802\.1X" <<< "$WIFI_INFO" || { grep -qi "5GHz" <<< "$WIFI_INFO" && grep -qi "20MHz" <<< "$WIFI_INFO"; }; then
        CORP_WIFI=1
        echo "🏢 检测到企业/高密 Wi-Fi 环境（WPA2/WPA3 Enterprise 或 5GHz 20MHz）：免给家用光猫/路由器修改建议，重点排查端侧 DNS/代理/IPv6 与本机后台流量。"
      fi
    fi
  fi
fi

if ifconfig awdl0 2>/dev/null | head -n 1 | grep -qE "<[^>]*UP"; then
  AWDL_UP=1
fi

echo
echo "=== 3. 分段 Ping（空闲基线） ==="
LAST_LOSS="100"
LAST_AVG="0"
LAST_MAX="0"
LAST_STD="0"
run_ping() {
  local label="$1"
  local target="$2"
  local probe_if output stats_line rtt_vals
  probe_if=$(route -n get -inet "$target" 2>/dev/null | route_field interface)
  echo "--- $label ($target)，出口接口 ${probe_if:-未知} ---"
  case "$probe_if" in
    utun*|tun*|ppp*|ipsec*) echo "探测经过隧道，请结合 VPN/代理路径解读。" ;;
  esac
  output=$(ping -n -i 0.2 -c "$PING_COUNT" -W 1000 -t "$PING_TIMEOUT" "$target" 2>&1)
  printf '%s\n' "$output" | tail -n 3
  stats_line=$(grep "packet loss" <<< "$output" | head -n 1 || true)
  LAST_LOSS=$(awk -F', ' '{for(i=1;i<=NF;i++) if($i ~ /packet loss/){gsub(/[^0-9.]/,"",$i); print $i; exit}}' <<< "$stats_line")
  [ -z "$LAST_LOSS" ] && LAST_LOSS="100"
  rtt_vals=$(awk -F'= ' '/round-trip|rtt/ {split($2,a,"/"); print a[2], a[3], a[4]}' <<< "$output" | head -n 1 || true)
  LAST_AVG=$(awk '{print $1}' <<< "$rtt_vals")
  LAST_MAX=$(awk '{print $2}' <<< "$rtt_vals")
  LAST_STD=$(awk '{print $3}' <<< "$rtt_vals")
  [ -z "$LAST_AVG" ] && LAST_AVG="0"
  [ -z "$LAST_MAX" ] && LAST_MAX="0"
  [ -z "$LAST_STD" ] && LAST_STD="0"
}

GW_LOSS=""
GW_AVG="0"
GW_MAX="0"
GW_STD="0"
[ -n "$CHILD_IP" ] && run_ping "Mesh 子节点" "$CHILD_IP"
[ -n "$NAS_IP" ] && run_ping "局域网 NAS" "$NAS_IP"
if [ -n "$MAIN_GW" ]; then
  run_ping "主路由或默认网关" "$MAIN_GW"
  GW_LOSS="$LAST_LOSS"
  GW_AVG="$LAST_AVG"
  GW_MAX="$LAST_MAX"
  GW_STD="$LAST_STD"
fi
run_ping "公网探测 AliDNS" "223.5.5.5"
PUB_LOSS="$LAST_LOSS"
PUB_AVG="$LAST_AVG"
PUB_STD="$LAST_STD"

echo
echo "=== 4. DNS 解析耗时与配置 ==="
DNS_FLAG="OK"
DNS_SUMMARY="未获取"
SYS_DNS_MS=""
ALI_DNS_MS=""
SCUTIL_DNS_SUM=$(scutil --dns 2>/dev/null | awk '/^resolver #1/,/^$/' | grep -E "resolver #1|nameserver\[|flags|reach" | head -n 10 || true)
if [ -n "$SCUTIL_DNS_SUM" ]; then
  while IFS= read -r line; do
    if [[ "$line" =~ nameserver\[[0-9]+\][[:space:]]*:[[:space:]]*([0-9a-fA-F:]+) ]] && [[ "${BASH_REMATCH[1]}" == *:* ]]; then
      ip6="${BASH_REMATCH[1]}"
      if [[ ! "$ip6" =~ ^(fe80:|fd|fc|::1) ]]; then
        masked=$(mask_ipv6 "$ip6")
        line="${line/$ip6/$masked}"
      fi
    fi
    printf '%s\n' "$line"
  done <<< "$SCUTIL_DNS_SUM"
fi

if command -v dig >/dev/null 2>&1; then
  SYS_DIG=$(run_with_timeout 3 dig +tries=1 +time=2 +stats www.baidu.com 2>/dev/null || true)
  SYS_DNS_MS=$(awk '/Query time:/ {print $4; exit}' <<< "$SYS_DIG")
  SYS_DNS_SRV=$(awk '/SERVER:/ {print $3; exit}' <<< "$SYS_DIG")
  ALI_DIG=$(run_with_timeout 3 dig @223.5.5.5 +tries=1 +time=2 +stats www.baidu.com 2>/dev/null || true)
  ALI_DNS_MS=$(awk '/Query time:/ {print $4; exit}' <<< "$ALI_DIG")
    echo "系统默认 DNS 解析耗时：${SYS_DNS_MS:-超时/失败} ms (${SYS_DNS_SRV:-未知})｜223.5.5.5 直连：${ALI_DNS_MS:-超时/失败} ms"
  if [ -z "$SYS_DNS_MS" ] && [ -n "$ALI_DNS_MS" ]; then
    DNS_FLAG="RED"
    DNS_SUMMARY="系统默认 DNS 超时，但直连 223.5.5.5 正常 (${ALI_DNS_MS} ms)"
    echo "🔴 警告：$DNS_SUMMARY"
  elif [ -n "$SYS_DNS_MS" ] && [ -n "$ALI_DNS_MS" ]; then
    DNS_DIFF=$((SYS_DNS_MS - ALI_DNS_MS))
    if [ "$DNS_DIFF" -gt 200 ] || [ "$SYS_DNS_MS" -ge 300 ]; then
      DNS_FLAG="RED"
      DNS_SUMMARY="系统 DNS 解析慢 (${SYS_DNS_MS} ms vs 223.5.5.5 ${ALI_DNS_MS} ms，差值 +${DNS_DIFF} ms)"
      echo "🔴 警告：$DNS_SUMMARY — 典型“测速很快但打开网页/App 先转圈”原因。"
    elif [ "$DNS_DIFF" -gt 100 ]; then
      DNS_FLAG="WARN"
      DNS_SUMMARY="系统 DNS 略慢 (${SYS_DNS_MS} ms vs 223.5.5.5 ${ALI_DNS_MS} ms，差值 +${DNS_DIFF} ms)"
      echo "🟡 提示：$DNS_SUMMARY"
    else
      DNS_SUMMARY="正常 (系统 ${SYS_DNS_MS} ms / 223.5.5.5 ${ALI_DNS_MS} ms)"
    fi
  elif [ -z "$SYS_DNS_MS" ]; then
    DNS_FLAG="WARN"
    DNS_SUMMARY="DNS 查询超时或当前受限"
  fi
else
  echo "未检测到 dig 命令，跳过 DNS 耗时对比。"
fi

echo
echo "=== 5. 系统代理和绕过配置 ==="
scutil --proxy 2>/dev/null | grep -E "HTTPEnable|HTTPPort|HTTPSEnable|HTTPSPort|SOCKSEnable|SOCKSPort|ProxyAutoConfigEnable|ExceptionsList|^[[:space:]]+[0-9]+ :" || true
PUBLIC_PROBE_IF=$(route -n get -inet 223.5.5.5 2>/dev/null | route_field interface || true)
PROXY_WARN=0
if scutil --proxy 2>/dev/null | grep -Eq "(HTTPEnable|HTTPSEnable|SOCKSEnable|ProxyAutoConfigEnable) : 1"; then
  PROXY_WARN=1
fi
case "$PUBLIC_PROBE_IF" in
  utun*|tun*|ppp*|ipsec*) PROXY_WARN=1 ;;
esac

echo
echo "=== 6. 本机当前后台流量快照（1 秒采样） ==="
STAT_IF="${ACTIVE_IF:-$WIFI_IF}"
BG_TX_HIGH=0
BG_RX_MBPS="0.00"
BG_TX_MBPS="0.00"
if [ -n "$STAT_IF" ]; then
  read_if_bytes() {
    netstat -ibn 2>/dev/null | awk -v iface="$1" '$1 == iface && $3 ~ /<Link/ {print $(NF-4), $(NF-1); exit}'
  }
  S1=$(read_if_bytes "$STAT_IF")
  sleep 1
  S2=$(read_if_bytes "$STAT_IF")
  if [ -n "$S1" ] && [ -n "$S2" ]; then
    RX1=$(awk '{print $1}' <<< "$S1")
    TX1=$(awk '{print $2}' <<< "$S1")
    RX2=$(awk '{print $1}' <<< "$S2")
    TX2=$(awk '{print $2}' <<< "$S2")
    BG_RX_MBPS=$(awk -v a="$RX1" -v b="$RX2" 'BEGIN{d=b-a; if(d<0)d=0; printf "%.2f", d*8/1000000}')
    BG_TX_MBPS=$(awk -v a="$TX1" -v b="$TX2" 'BEGIN{d=b-a; if(d<0)d=0; printf "%.2f", d*8/1000000}')
    echo "接口 $STAT_IF 空闲后台速率：下行 ${BG_RX_MBPS} Mbps｜上行 ${BG_TX_MBPS} Mbps"
    if awk "BEGIN{exit !($BG_TX_MBPS >= 1.5)}"; then
      BG_TX_HIGH=1
      echo "⚠️ 本机当前正在持续后台上传（${BG_TX_MBPS} Mbps），可能为 iCloud / 网盘 / 同步 / 系统更新偷跑，极易引发家用上行 Bufferbloat 飙升。"
    fi
  else
    echo "未采集到接口 $STAT_IF 字节计数。"
  fi
fi

echo
echo "=== 7. 公网 IPv6 真通探测（后缀已脱敏） ==="
CHECK_IF="${ACTIVE_IF:-$WIFI_IF}"
IPV6_STATUS="NONE"
IPV6_BLACKHOLE=0
if [ -n "$CHECK_IF" ]; then
  IPV6_LIST=$(ifconfig "$CHECK_IF" 2>/dev/null | awk '/inet6 / && $2 !~ /^fe80:/ && $2 !~ /^fd/ && $2 !~ /^fc/ {print $2}')
  if [ -n "$IPV6_LIST" ]; then
    while IFS= read -r addr; do
      [ -z "$addr" ] && continue
      echo "已检测到公网 IPv6：$(mask_ipv6 "$addr")"
    done <<< "$IPV6_LIST"
    if command -v ping6 >/dev/null 2>&1; then
      V6_OUT=$(run_with_timeout 3 ping6 -n -c 3 -i 0.3 2400:3200::1 2>&1 || true)
      V6_RX=$(awk -F', ' '/packets received/ {for(i=1;i<=NF;i++) if($i ~ /received/){gsub(/[^0-9]/,"",$i); print $i; exit}}' <<< "$V6_OUT")
      [ -z "$V6_RX" ] && V6_RX=0
      if [ "$V6_RX" -gt 0 ]; then
        IPV6_STATUS="OK"
        echo "🟢 IPv6 外网连通正常 (2400:3200::1 收到 ${V6_RX}/3 包)。"
      else
        IPV6_STATUS="BLACKHOLE"
        IPV6_BLACKHOLE=1
        echo "🔴 ⚠️ IPv6 黑洞：本机拿到了公网 IPv6 地址，但 2400:3200::1 不通（浏览器会先等 IPv6 超时再回退 IPv4，造成明显卡顿）。"
      fi
    fi
  else
    echo "接口 ${CHECK_IF} 未检测到公网 IPv6 地址。"
  fi
fi

echo
echo "=== 8. MTU 黑洞探测 & 前 4 跳 Traceroute ==="
MTU_BLACKHOLE=0
MTU_STATUS="OK"
MTU_OUT=$(ping -D -s 1464 -c 2 -W 1000 -t 3 223.5.5.5 2>&1 || true)
if grep -qE "0\.0% packet loss|50\.0% packet loss" <<< "$MTU_OUT" && ! grep -q "Message too long" <<< "$MTU_OUT"; then
  echo "🟢 MTU 探测正常 (DF 1464B + 28B = 1492B 直达 223.5.5.5)。"
elif [ "$PUB_LOSS" != "100" ]; then
  MTU_1400=$(ping -D -s 1400 -c 2 -W 1000 -t 3 223.5.5.5 2>&1 || true)
  if grep -qE "0\.0% packet loss|50\.0% packet loss" <<< "$MTU_1400"; then
    MTU_BLACKHOLE=1
    MTU_STATUS="BLACKHOLE"
    echo "🔴 检测到 MTU 黑洞：56B 小包可通但 1464B 不通（1400B 可通），常见于 PPPoE 1492/1480 或 VPN MSS 未钳制，表现为测速正常但网页/图床加载卡死。"
  else
    MTU_STATUS="WARN"
    echo "🟡 大包 ICMP (DF 1464B / 1400B) 未收到回包，可能受网络策略或当前隧道限制。"
  fi
else
  MTU_STATUS="SKIP"
  echo "公网小包不可达，跳过 MTU 对比。"
fi

NAT_STATE="UNKNOWN"
CGNAT_SEEN=0
if command -v traceroute >/dev/null 2>&1; then
  TR_OUT=$(run_with_timeout 5 traceroute -n -m 4 -q 1 -w 1 223.5.5.5 2>&1 || true)
  RFC1918_HOPS=0
  NON_PRIV_HOPS=0
  SEEN_IPS=""
  while IFS= read -r line; do
    if [[ "$line" =~ ^[[:space:]]*([0-9]+)[[:space:]]+([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)(.*)$ ]]; then
      hop="${BASH_REMATCH[1]}"
      ip="${BASH_REMATCH[2]}"
      rest="${BASH_REMATCH[3]}"
      if awk -v ip="$ip" 'BEGIN{split(ip,o,"."); if(o[1]==10 || (o[1]==192 && o[2]==168) || (o[1]==172 && o[2]>=16 && o[2]<=31)) exit 0; exit 1}'; then
        if ! grep -qF "[$ip]" <<< "$SEEN_IPS"; then
          SEEN_IPS="${SEEN_IPS}[$ip]"
          RFC1918_HOPS=$((RFC1918_HOPS + 1))
        fi
        echo "  跳 $hop: $ip (内网)$rest"
      elif awk -v ip="$ip" 'BEGIN{split(ip,o,"."); if(o[1]==100 && o[2]>=64 && o[2]<=127) exit 0; exit 1}'; then
        CGNAT_SEEN=1
        NON_PRIV_HOPS=$((NON_PRIV_HOPS + 1))
        echo "  跳 $hop: $ip (运营商 CGNAT)$rest"
      else
        NON_PRIV_HOPS=$((NON_PRIV_HOPS + 1))
        masked_ip=$(awk -F'.' '{print $1"."$2"."$3".xxx"}' <<< "$ip")
        echo "  跳 $hop: $masked_ip (公网)$rest"
      fi
    elif [[ "$line" =~ ^[[:space:]]*([0-9]+)[[:space:]]+\* ]]; then
      echo "  $line"
    fi
  done <<< "$TR_OUT"

  if [ "$RFC1918_HOPS" -ge 2 ]; then
    NAT_STATE="DOUBLE_NAT"
    echo "⚠️ 前 4 跳出现 ${RFC1918_HOPS} 个不同私网地址：疑似双层 NAT（光猫大概率仍为路由模式、未改桥接，请勿直接改主路由 PPPoE）。"
  elif [ "$RFC1918_HOPS" -eq 1 ] && [ "$NON_PRIV_HOPS" -ge 1 ]; then
    NAT_STATE="SINGLE_NAT"
    echo "🟢 NAT 层级清晰（1 层私网直出）：主路由直接拨号或光猫已桥接。"
  elif [ "$RFC1918_HOPS" -eq 0 ] && [ "$NON_PRIV_HOPS" -eq 0 ]; then
    NAT_STATE="HIDDEN"
    echo "ℹ️ 前 4 跳 ICMP 超时未回显（常见于开启了代理 TUN 或路由器禁响应 TTL 超时）。"
  fi
  [ "$CGNAT_SEEN" = 1 ] && echo "ℹ️ 检测到运营商 CGNAT (100.64.x.x)，若联机/NAS 外网直连受限属运营商大内网属性。"
fi

echo
echo "=== 9. 吞吐与负载响应 (Bufferbloat) ==="
if [ "$QUICK" = 1 ] && [ "$FORCE_SPEED" = 0 ]; then
  echo "已跳过（--quick 模式）；加 --speed 可直接测吞吐，或在浏览器打开 https://speedtest.dayai.vip 测国内上下行。"
elif command -v networkQuality >/dev/null 2>&1; then
  if [ "$PROXY_WARN" = 1 ]; then
    echo "⚠️ 检测到系统代理或 VPN 隧道已开启，以下 networkQuality 结果可能受代理节点影响（国内直连可在浏览器打开 https://speedtest.dayai.vip 对照）。"
  fi
  networkQuality -s 2>/dev/null || echo "networkQuality 执行失败或当前离线。"
else
  echo "当前系统不支持 networkQuality（需 macOS 12+）。"
fi

echo
echo "=== 10. 自动体检结论与下一步建议 ==="
IS_WIFI_IF=0
if [ -n "$WIFI_IF" ] && [ "$ACTIVE_IF" = "$WIFI_IF" ]; then
  IS_WIFI_IF=1
fi

if [ "$LINK_CAP_100" = 1 ]; then
  PHY_LIGHT="🔴 红灯：检测到百兆协商 (100baseTX)，物理上限被锁死在 ~94 Mbps"
elif [ "$CORP_WIFI" = 1 ]; then
  PHY_LIGHT="🏢 企业/高密 Wi-Fi ($ACTIVE_IF)：受控无线环境（免改家用光猫/路由建议）"
elif [ "$IS_WIFI_IF" = 1 ]; then
  PHY_LIGHT="🟢/🟡 无线接入 ($ACTIVE_IF)：Wi-Fi 实际速率受频段与穿墙影响"
else
  PHY_LIGHT="🟢 绿灯：物理链路握手正常 ($ACTIVE_IF)"
fi

GW_FLAG="OK"
if [ -z "$MAIN_GW" ]; then
  GW_LIGHT="🟡 黄灯：未识别直连网关（可能被 VPN/TUN 接管默认路由）"
  GW_FLAG="WARN"
elif awk "BEGIN{exit !($GW_LOSS >= 5 || $GW_AVG >= 20 || $GW_STD >= 10)}"; then
  GW_LIGHT="🔴 红灯：网关延迟/抖动偏高 (均值 ${GW_AVG}ms, 最大 ${GW_MAX}ms, 抖动 ${GW_STD}ms, 丢包 ${GW_LOSS}%)"
  GW_FLAG="RED"
elif awk "BEGIN{exit !($GW_LOSS > 0 || $GW_AVG > 6 || $GW_STD > 3 || $GW_MAX >= 25)}"; then
  GW_LIGHT="🟡 黄灯：网关有波动或尖刺 (均值 ${GW_AVG}ms, 最大 ${GW_MAX}ms, 抖动 ${GW_STD}ms, 丢包 ${GW_LOSS}%)"
  GW_FLAG="WARN"
else
  GW_LIGHT="🟢 绿灯：到主路由稳定 (均值 ${GW_AVG}ms, 抖动 ${GW_STD}ms, 丢包 ${GW_LOSS}%)"
fi

PUB_FLAG="OK"
if awk "BEGIN{exit !($PUB_LOSS >= 5 || $PUB_AVG >= 90)}"; then
  PUB_LIGHT="🔴 红灯：公网探测高延迟或丢包 (均值 ${PUB_AVG}ms, 丢包 ${PUB_LOSS}%)"
  PUB_FLAG="RED"
elif [ "$PROXY_WARN" = 1 ]; then
  PUB_LIGHT="🟡 黄灯：代理/VPN 已开启（公网探测 ${PUB_AVG}ms，部分卡顿可能由分流/节点引起）"
  PUB_FLAG="WARN"
else
  PUB_LIGHT="🟢 绿灯：公网出口连通稳定 (均值 ${PUB_AVG}ms, 抖动 ${PUB_STD}ms, 丢包 ${PUB_LOSS}%)"
fi

AWDL_SPIKE=0
if [ "$IS_WIFI_IF" = 1 ] && awk "BEGIN{exit !($GW_MAX >= 25 || $GW_STD >= 5)}"; then
  if [ -n "$WIFI_RSSI" ] && [ "$WIFI_RSSI" -ge -65 ] 2>/dev/null; then
    AWDL_SPIKE=1
  elif [ "$AWDL_UP" = 1 ]; then
    AWDL_SPIKE=1
  fi
fi

echo "- 物理层（网线/网卡）：${PHY_LIGHT}"
echo "- 局域网网关（路由器/Mesh）：${GW_LIGHT}"
echo "- 公网出口与代理：${PUB_LIGHT}"
echo "- DNS 解析（对比 223.5.5.5）：$( [ "$DNS_FLAG" = "RED" ] && echo "🔴 ${DNS_SUMMARY}" || { [ "$DNS_FLAG" = "WARN" ] && echo "🟡 ${DNS_SUMMARY}" || echo "🟢 ${DNS_SUMMARY}"; } )"
echo "- 本机后台流量：${STAT_IF} 下行 ${BG_RX_MBPS} / 上行 ${BG_TX_MBPS} Mbps$( [ "$BG_TX_HIGH" = 1 ] && echo " (⚠️ 本机持续后台上传)" || echo "" )"
echo "- IPv6 / MTU / NAT：IPv6=${IPV6_STATUS}｜MTU=${MTU_STATUS}｜NAT=${NAT_STATE}"

echo
echo "【白话诊断】"
if [ "$LINK_CAP_100" = 1 ]; then
  echo "  真凶大概率在「网线或网口」：网卡仅握手到 100M，千兆宽带也被卡死在 94 Mbps。"
elif [ "$CORP_WIFI" = 1 ]; then
  echo "  当前处于企业或高密 Wi-Fi 环境：问题若发生多在代理分流、DNS 耗时或 IPv6 黑洞，不适用家用光猫/路由器改桥接方案。"
elif [ "$IPV6_BLACKHOLE" = 1 ]; then
  echo "  发现典型「IPv6 黑洞」：系统拿到了公网 IPv6 但外网不可达，网页/App 会先等 IPv6 超时再切 IPv4 导致频繁转圈。"
elif [ "$DNS_FLAG" = "RED" ]; then
  echo "  瓶颈在「DNS 解析卡顿」：测速带宽可能正常，但每次开网页或 App 都要先等 DNS 慢解析（$DNS_SUMMARY）。"
elif [ "$MTU_BLACKHOLE" = 1 ]; then
  echo "  发现「MTU 黑洞」：小包 Ping 正常但大包无法直达，典型表现是测速正常但网页/图片/大接口经常卡住。"
elif [ "$BG_TX_HIGH" = 1 ]; then
  echo "  本机此刻正在持续后台上传（${BG_TX_MBPS} Mbps），大概率是网盘/iCloud/同步占满家用上行造成全局卡顿。"
elif [ "$GW_FLAG" = "RED" ]; then
  echo "  真凶在「家里无线/Mesh 内网段」：连本机到主路由的延迟抖动都已失真，和运营商无关。"
elif [ "$AWDL_SPIKE" = 1 ]; then
  echo "  Wi-Fi 信号不弱但到网关出现周期性高延迟尖刺（最大 ${GW_MAX}ms），苹果 macOS 常见于 awdl0（隔空投送/随航/通用控制）扫频抢占。"
elif [ "$PUB_FLAG" = "RED" ]; then
  echo "  局域网内段尚可，瓶颈在「公网出口、代理节点或家里上行被上传打满」。"
elif [ "$GW_FLAG" = "WARN" ] && [ "$IS_WIFI_IF" = 1 ]; then
  echo "  整体可通，但无线到网关存在轻微抖动（常见于隔墙 Wi-Fi 或粘在 2.4GHz / Mesh 无线回程）。"
elif [ "$PROXY_WARN" = 1 ]; then
  echo "  物理层和局域网基线正常；注意你开启了代理/VPN，若只有特定国内软件或 NAS 卡顿，优先检查代理分流绕过规则。"
else
  echo "  本机物理层、网关、DNS 与出口基础指标均健康。若某房间/手机卡，问题多在那个房间的 Wi-Fi 信号或他人占满上行。"
fi

echo
echo "【建议下一步】"
if [ "$LINK_CAP_100" = 1 ]; then
  echo "  1. 先做这一项：检查网线是否为 8 芯六类线、是否插在光猫/路由器的千兆口（非百兆口），换线后重跑本脚本验收。"
elif [ "$CORP_WIFI" = 1 ]; then
  echo "  1. 先做这一项：保持当前无线不折腾网关，优先排查代理分流、关闭无用 IPv6 或对比系统 DNS（$DNS_SUMMARY）。"
elif [ "$IPV6_BLACKHOLE" = 1 ]; then
  echo "  1. 先做这一项：临时将当前网卡的「配置 IPv6」改为「仅限本地链路」（或关闭无效 IPv6）后复测网页打开速度。"
elif [ "$DNS_FLAG" = "RED" ]; then
  echo "  1. 先做这一项：将当前网络 DNS 临时改为 223.5.5.5（并关闭异常 DoH/DoT），测试网页秒开是否恢复。"
elif [ "$MTU_BLACKHOLE" = 1 ]; then
  echo "  1. 先做这一项：检查 VPN 客户端或路由器 PPPoE MTU/MSS 钳制（建议设为 1480/1492 对应 MSS 1440）。"
elif [ "$BG_TX_HIGH" = 1 ]; then
  echo "  1. 先做这一项：打开「活动监视器 → 网络」确认并暂停正在上传的网盘/iCloud 进程，再复测延迟。"
elif [ "$AWDL_SPIKE" = 1 ]; then
  echo "  1. 先做这一项：临时关闭「隔空投送（改为接收关闭）」或断开源/随航设备，确认网关延迟尖刺是否消失。"
elif [ "$GW_FLAG" = "RED" ] || { [ "$GW_FLAG" = "WARN" ] && [ "$IS_WIFI_IF" = 1 ]; }; then
  echo "  1. 先做这一项：原地开关 Wi-Fi 3 秒重连（排查苹果粘滞漫游），或用网线/靠近主路由对比测试一次。"
elif [ "$PROXY_WARN" = 1 ]; then
  echo "  1. 先做这一项：临时关闭系统代理或确认代理已绕过局域网段（192.168.0.0/16）及国内网盘/远程桌面进程。"
else
  echo "  1. 先做这一项：打开 https://speedtest.dayai.vip 在卡顿设备/房间测一次真实上下行与负载抖动。"
fi
echo "  2. 用 AI 深度排障：把上面完整输出直接发给 AI；如果你使用 Claude Code / Antigravity / Codex，可直接运行一行命令安装 WiFidoctor Skill（会自动提示安装位置和触发方法）："
echo "     curl -fsSL https://speedtest.dayai.vip/install.sh | bash"

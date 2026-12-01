#!/usr/bin/env bash
# 用法：./diagnose_mac.sh [--quick] [主路由IPv4] [子路由IPv4] [NAS IPv4]

set -u

QUICK=0
PING_COUNT=10
PING_TIMEOUT=6
if [ "${1:-}" = "--quick" ]; then
  QUICK=1
  PING_COUNT=4
  PING_TIMEOUT=3
  shift
fi

MAIN_GW="${1:-}"
CHILD_IP="${2:-}"
NAS_IP="${3:-}"

route_field() {
  awk -v field="$1:" '$1 == field {print $2; exit}'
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
HW_PORTS=$(networksetup -listallhardwareports 2>/dev/null || true)
WIFI_IF=$(awk -F ': ' '/^Hardware Port: (Wi-Fi|AirPort)$/ {getline; print $2; exit}' <<< "$HW_PORTS")
if [ -n "$ACTIVE_IF" ]; then
  echo "--- $ACTIVE_IF ---"
  ACTIVE_INFO=$(ifconfig "$ACTIVE_IF" 2>/dev/null | awk '/inet |media:|status:/')
  printf '%s\n' "$ACTIVE_INFO"
  if grep -q "100baseTX" <<< "$ACTIVE_INFO"; then
    echo "⚠️ 检测到百兆协商 (100baseTX)：速度会被限制在 ~94 Mbps，请优先排查 4 芯网线、百兆端口或水晶头。"
  fi
fi
if [ -n "$WIFI_IF" ]; then
  WIFI_STATUS=$(ifconfig "$WIFI_IF" 2>/dev/null | awk '/inet |media:|status:/')
  if [ "$WIFI_IF" != "$ACTIVE_IF" ]; then
    printf '%s\n' "--- $WIFI_IF ---" "$WIFI_STATUS"
  fi
  if [ "$QUICK" = 0 ] && grep -q "status: active" <<< "$WIFI_STATUS"; then
    system_profiler SPAirPortDataType 2>/dev/null | grep -A 10 "Current Network Information" | head -n 12
  fi
fi

echo
echo "=== 3. 分段 Ping（空闲基线） ==="
run_ping() {
  local label="$1"
  local target="$2"
  local probe_if output
  probe_if=$(route -n get -inet "$target" 2>/dev/null | route_field interface)
  echo "--- $label ($target)，出口接口 ${probe_if:-未知} ---"
  case "$probe_if" in
    utun*|tun*|ppp*|ipsec*) echo "探测经过隧道，请结合 VPN/代理路径解读。" ;;
  esac
  output=$(ping -n -i 0.2 -c "$PING_COUNT" -W 1000 -t "$PING_TIMEOUT" "$target" 2>&1)
  printf '%s\n' "$output" | tail -n 3
}

[ -n "$CHILD_IP" ] && run_ping "Mesh 子节点" "$CHILD_IP"
[ -n "$NAS_IP" ] && run_ping "局域网 NAS" "$NAS_IP"
[ -n "$MAIN_GW" ] && run_ping "主路由或默认网关" "$MAIN_GW"
run_ping "公网探测 AliDNS" "223.5.5.5"

echo
echo "=== 4. 系统代理和绕过配置 ==="
scutil --proxy 2>/dev/null | grep -E "HTTPEnable|HTTPPort|HTTPSEnable|HTTPSPort|SOCKSEnable|SOCKSPort|ProxyAutoConfigEnable|ExceptionsList|^[[:space:]]+[0-9]+ :" || true

echo
echo "=== 5. 吞吐与负载响应 (Bufferbloat) ==="
if [ "$QUICK" = 1 ]; then
  echo "已跳过（--quick 模式）；去掉 --quick 可运行 macOS 原生 networkQuality -s 测速。"
elif command -v networkQuality >/dev/null 2>&1; then
  networkQuality -s 2>/dev/null || echo "networkQuality 执行失败或当前离线。"
else
  echo "当前系统不支持 networkQuality（需 macOS 12+）。"
fi

echo
echo "=== 6. 公网 IPv6 可达性（后缀已脱敏） ==="
CHECK_IF="${ACTIVE_IF:-$WIFI_IF}"
if [ -n "$CHECK_IF" ]; then
  IPV6_LIST=$(ifconfig "$CHECK_IF" 2>/dev/null | awk '/inet6 / && $2 !~ /^fe80:/ && $2 !~ /^fd/ && $2 !~ /^fc/ {print $2}')
  if [ -n "$IPV6_LIST" ]; then
    echo "$IPV6_LIST" | while read -r addr; do
      prefix=$(echo "$addr" | cut -d':' -f1-4)
      echo "已检测到公网 IPv6：${prefix}:xxxx:xxxx:xxxx:xxxx"
    done
  else
    echo "接口 ${CHECK_IF} 未检测到公网 IPv6 地址。"
  fi
fi

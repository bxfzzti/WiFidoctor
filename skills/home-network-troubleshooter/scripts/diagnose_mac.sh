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
  if [ "$QUICK" = 0 ] && grep -q "status: active" <<< "$WIFI_STATUS"; then
    system_profiler SPAirPortDataType 2>/dev/null | grep -A 10 "Current Network Information" | head -n 12
  fi
fi

echo
echo "=== 3. 分段 Ping（空闲基线） ==="
LAST_LOSS="100"
LAST_AVG="0"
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
  rtt_vals=$(awk -F'= ' '/round-trip|rtt/ {split($2,a,"/"); print a[2], a[4]}' <<< "$output" | head -n 1 || true)
  LAST_AVG=$(awk '{print $1}' <<< "$rtt_vals")
  LAST_STD=$(awk '{print $2}' <<< "$rtt_vals")
  [ -z "$LAST_AVG" ] && LAST_AVG="0"
  [ -z "$LAST_STD" ] && LAST_STD="0"
}

GW_LOSS=""
GW_AVG="0"
GW_STD="0"
[ -n "$CHILD_IP" ] && run_ping "Mesh 子节点" "$CHILD_IP"
[ -n "$NAS_IP" ] && run_ping "局域网 NAS" "$NAS_IP"
if [ -n "$MAIN_GW" ]; then
  run_ping "主路由或默认网关" "$MAIN_GW"
  GW_LOSS="$LAST_LOSS"
  GW_AVG="$LAST_AVG"
  GW_STD="$LAST_STD"
fi
run_ping "公网探测 AliDNS" "223.5.5.5"
PUB_LOSS="$LAST_LOSS"
PUB_AVG="$LAST_AVG"
PUB_STD="$LAST_STD"

echo
echo "=== 4. 系统代理和绕过配置 ==="
scutil --proxy 2>/dev/null | grep -E "HTTPEnable|HTTPPort|HTTPSEnable|HTTPSPort|SOCKSEnable|SOCKSPort|ProxyAutoConfigEnable|ExceptionsList|^[[:space:]]+[0-9]+ :" || true

echo
echo "=== 5. 吞吐与负载响应 (Bufferbloat) ==="
PUBLIC_PROBE_IF=$(route -n get -inet 223.5.5.5 2>/dev/null | route_field interface || true)
PROXY_WARN=0
if scutil --proxy 2>/dev/null | grep -Eq "(HTTPEnable|HTTPSEnable|SOCKSEnable|ProxyAutoConfigEnable) : 1"; then
  PROXY_WARN=1
fi
case "$PUBLIC_PROBE_IF" in
  utun*|tun*|ppp*|ipsec*) PROXY_WARN=1 ;;
esac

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

echo
echo "=== 7. 自动体检结论与下一步建议 ==="
IS_WIFI_IF=0
if [ -n "$WIFI_IF" ] && [ "$ACTIVE_IF" = "$WIFI_IF" ]; then
  IS_WIFI_IF=1
fi

if [ "$LINK_CAP_100" = 1 ]; then
  PHY_LIGHT="🔴 红灯：检测到百兆协商 (100baseTX)，物理上限被锁死在 ~94 Mbps"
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
  GW_LIGHT="🔴 红灯：网关延迟/抖动偏高 (均值 ${GW_AVG}ms, 抖动 ${GW_STD}ms, 丢包 ${GW_LOSS}%)"
  GW_FLAG="RED"
elif awk "BEGIN{exit !($GW_LOSS > 0 || $GW_AVG > 6 || $GW_STD > 3)}"; then
  GW_LIGHT="🟡 黄灯：网关有轻度波动 (均值 ${GW_AVG}ms, 抖动 ${GW_STD}ms, 丢包 ${GW_LOSS}%)"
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

echo "- 物理层（网线/网卡）：$PHY_LIGHT"
echo "- 局域网网关（路由器/Mesh）：$GW_LIGHT"
echo "- 公网出口与代理：$PUB_LIGHT"

echo
echo "【白话诊断】"
if [ "$LINK_CAP_100" = 1 ]; then
  echo "  真凶大概率在「网线或网口」：网卡仅握手到 100M，千兆宽带也被卡死在 94 Mbps。"
elif [ "$GW_FLAG" = "RED" ]; then
  echo "  真凶在「家里无线/Mesh 内网段」：连本机到主路由的延迟抖动都已失真，和运营商无关。"
elif [ "$PUB_FLAG" = "RED" ]; then
  echo "  局域网内段尚可，瓶颈在「公网出口、代理节点或家里上行被上传打满」。"
elif [ "$GW_FLAG" = "WARN" ] && [ "$IS_WIFI_IF" = 1 ]; then
  echo "  整体可通，但无线到网关存在轻微抖动（常见于隔墙 Wi-Fi 或粘在 2.4GHz / Mesh 无线回程）。"
elif [ "$PROXY_WARN" = 1 ]; then
  echo "  物理层和局域网基线正常；注意你开启了代理/VPN，若只有特定国内软件或 NAS 卡顿，优先检查代理分流绕过规则。"
else
  echo "  本机到网关与公网基础延迟均健康（未见明显物理降速或丢包）。若某房间/手机卡，问题多在那个房间的 Wi-Fi 信号或上行拥塞。"
fi

echo
echo "【建议下一步】"
if [ "$LINK_CAP_100" = 1 ]; then
  echo "  1. 先做这一项：检查网线是否为 8 芯六类线、是否插在光猫/路由器的千兆口（非百兆口），换线后重跑本脚本验收。"
elif [ "$GW_FLAG" = "RED" ] || { [ "$GW_FLAG" = "WARN" ] && [ "$IS_WIFI_IF" = 1 ]; }; then
  echo "  1. 先做这一项：原地开关 Wi-Fi 3 秒重连（排查苹果粘滞漫游），或用网线/靠近主路由对比测试一次。"
elif [ "$PROXY_WARN" = 1 ]; then
  echo "  1. 先做这一项：临时关闭系统代理或确认代理已绕过局域网段（192.168.0.0/16）及国内网盘/远程桌面进程。"
else
  echo "  1. 先做这一项：打开 https://speedtest.dayai.vip 在卡顿设备/房间测一次真实上下行与负载抖动。"
fi
echo "  2. 用 AI 深度排障：把上面完整输出直接发给 AI；如果你使用 Claude Code / Antigravity / Codex，可直接运行一行命令安装 WiFidoctor Skill（会自动提示安装位置和触发方法）："
echo "     curl -fsSL https://speedtest.dayai.vip/install.sh | bash"

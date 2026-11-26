#!/usr/bin/env bash
# macOS Home Network Segmented Diagnostic Script
# Usage: ./diagnose_mac.sh [main_router_ip] [child_router_ip] [nas_ip]

set -u

MAIN_GW="${1:-}"
CHILD_IP="${2:-}"
NAS_IP="${3:-}"

echo "=========================================="
echo " 1. Active Route & Interface"
echo "=========================================="
DEFAULT_INFO=$(route -n get default 2>/dev/null || true)
ACTIVE_IF=$(echo "$DEFAULT_INFO" | awk '/interface:/{print $2}')
DETECTED_GW=$(echo "$DEFAULT_INFO" | awk '/gateway:/{print $2}')
[ -z "$MAIN_GW" ] && MAIN_GW="$DETECTED_GW"

echo "Active Interface : ${ACTIVE_IF:-unknown}"
echo "Default Gateway  : ${MAIN_GW:-unknown}"

echo ""
echo "=========================================="
echo " 2. Physical Layer (Ethernet & Wi-Fi)"
echo "=========================================="
echo "--- Ethernet (en0) ---"
ifconfig en0 2>/dev/null | grep -E "inet |media:|status:" || echo "en0 not found"

echo "--- Wi-Fi (en1) ---"
ifconfig en1 2>/dev/null | grep -E "inet |status:" || echo "en1 not found"
if ifconfig en1 2>/dev/null | grep -q "status: active"; then
  system_profiler SPAirPortDataType 2>/dev/null | grep -A 10 "Current Network Information" | head -n 12 || true
fi

echo ""
echo "=========================================="
echo " 3. Segmented Ping (Idle Latency & Jitter)"
echo "=========================================="
run_ping() {
  local label="$1"
  local target="$2"
  echo "--- ${label} (${target}) ---"
  ping -i 0.2 -c 10 "$target" 2>/dev/null | tail -n 3 || echo "Ping failed for ${target}"
}

[ -n "$CHILD_IP" ] && run_ping "Child Router" "$CHILD_IP"
[ -n "$NAS_IP" ] && run_ping "Local NAS" "$NAS_IP"
[ -n "$MAIN_GW" ] && run_ping "Main Router / Gateway" "$MAIN_GW"
run_ping "Public DNS (AliDNS)" "223.5.5.5"

echo ""
echo "=========================================="
echo " 4. System Proxy & Bypass Configuration"
echo "=========================================="
scutil --proxy 2>/dev/null | grep -E "HTTPEnable|HTTPPort|SOCKSEnable|SOCKSPort|ExceptionsList|^[[:space:]]+[0-9]+ :" || true

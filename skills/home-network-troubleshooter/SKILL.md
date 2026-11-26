---
name: home-network-troubleshooter
description: >-
  Systematic troubleshooting runbook for home gigabit broadband slowness, high latency/jitter,
  Mesh Wi-Fi sticky-client roaming issues, slow NAS/smart storage transfers, and laggy LAN remote desktop
  (e.g., UU Remote). Use this skill whenever the user reports slow internet on gigabit broadband,
  Wi-Fi/Mesh instability, slow local NAS access, or asks to optimize their home router and proxy setup.
---

# Home Network Troubleshooter

A disciplined, evidence-first troubleshooting workflow for diagnosing and optimizing home gigabit networks (router + Mesh/repeater + NAS + proxy).

**Core Principle**: Never guess or tweak random Wi-Fi parameters first. Always follow **Global Router State -> Physical Layer -> Segmented Ping -> Software/Proxy -> Single-Variable Fix & Re-test**.

---

## Mandatory Safety Rules

1. **Never switch WAN mode (DHCP <-> PPPoE) blindly**: Changing a router from DHCP to PPPoE while the ISP optical modem is still in router mode will immediately disconnect the entire home network. Always confirm optical modem bridge mode first.
2. **Never remove/reset a Mesh child router remotely if the agent's host machine relies solely on that child router for internet**: Warn the user and let them reconfigure via mobile phone first so the session does not drop mid-configuration.
3. **One variable at a time**: After every configuration change, re-measure the exact same metric (segmented ping + speed test). If worse, immediately revert.
4. **Never leak credentials**: Do not echo router passwords, broadband credentials, or proxy subscription tokens into committed files or public logs.

---

## Standard 5-Step Troubleshooting Funnel

```mermaid
flowchart TD
    A["发现网速慢 / 抖动高 / NAS或远程卡"] --> B["第1步: 查主路由全局后台"]

    B --> B1{"有无设备占满带宽 或 跨房粘连?"}
    B1 -->|"有"| F1["处理偷跑设备 / 拆Mesh改独立名无线中继"]
    B1 -->|"无"| B2{"WAN历史峰值达900M+ 且无QoS限速?"}
    B2 -->|"否"| F2["查光猫千兆口 / 改桥接PPPoE / 联系运营商"]
    B2 -->|"是"| C["第2步: 查本机物理层协商状态"]

    C --> C1{"有线1000baseT 或 5G满速协商?"}
    C1 -->|"否 (如100baseTX或2.4G)"| F3["换六类8芯千兆圆线 / 切回5G频段"]
    C1 -->|"是"| D["第3步: 分段 Ping 精准定界"]

    D --> D1{"本机到身边子路由延迟高?"}
    D1 -->|"是 (大于3ms或高抖动)"| F4["台式机/NAS改千兆网线直连子路由"]
    D1 -->|"否 (约0.5ms正常)"| D2{"子路由到主路由延迟高或丢包?"}
    D2 -->|"是 (无线回程拥堵)"| F5["切80MHz干净信道 / 终极方案上隐形光纤有线回程"]
    D2 -->|"否 (约1至5ms正常)"| E["第4步: 查本机代理与目标设备"]

    E --> E1{"代理是否误劫持 或 NAS自身接口超时?"}
    E1 -->|"是"| F6["加代理直连绕过 / 重启假死的NAS"]
    E1 -->|"否"| F7["核实运营商晚高峰跨省波动或换本地测速节点"]

    F1 --> V["单变量复测: 测速 + Ping抖动验收"]
    F2 --> V
    F3 --> V
    F4 --> V
    F5 --> V
    F6 --> V
    F7 --> V
    V --> V1{"达标了吗?"}
    V1 -->|"未达标 (还有其他瓶颈)"| B
    V1 -->|"已达标"| Z["优化完成"]
```

---

## Step-by-Step Execution Procedure

### Step 1: Global Main Router Inspection (Read-Only First)
Inspect the main router admin panel (e.g., `http://192.168.31.1` for Xiaomi/Redmi) before touching any setting:
1. **WAN Peak & Link**: Verify WAN port speed (`1000M` / `2.5G`), connection type (`DHCP` double-NAT vs `PPPoE`), IPv6 status, and historical WAN peak speed (if WAN peak already hit `900+ Mbps`, the ISP broadband itself is healthy).
2. **Real-Time Device Traffic Ranking**: Sort all online clients by live `downspeed + upspeed`. A single device saturating the `30–50 Mbps` residential upload bandwidth will push whole-home jitter above `100 ms`.
3. **Device Topology & Sticky Clients**: Verify which router node (`parent`) each device is actually attached to. Apple devices (iPhone/MacBook) frequently stick to a distant Mesh child router through walls instead of switching to the nearby main router.
4. **QoS & Overhead Toggles**: Verify QoS speed limits are disabled; disable noisy background scans if warned by vendor UI (e.g., Xiaomi AIoT auto-scan).

### Step 2: Endpoint Physical Layer Verification
Run the helper script [diagnose_mac.sh](./scripts/diagnose_mac.sh) on macOS (or equivalent commands):
- **Wired Ethernet**: Confirm active interface is `en0` and `media` shows **`1000baseT`** (or higher). If it shows **`100baseTX`**, the bottleneck is a 4-wire legacy cable, damaged core, or 100M port.
- **Wi-Fi**: Check `PHY Mode` (`802.11ax` vs `ac`), `Channel` (`5GHz` vs `2.4GHz`, `80MHz` vs `160MHz`), `Signal / Noise` (optimal `-35` to `-65 dBm`; weaker than `-72 dBm` degrades rapidly; stronger than `-20 dBm` at max TX power can cause near-field saturation), and `Transmit Rate` (real-world Wi-Fi throughput is typically `55%–65%` of Tx Rate).

### Step 3: Segmented Ping Isolation
Never rely on an external speed test alone. Run rapid pings (`ping -i 0.2 -c 10`) sequentially against 3 targets under **idle** conditions (do not overlap with an active speed test):
1. **Segment 1 — Host -> Nearby Child Router**: Wired should be `< 1 ms` (`stddev < 0.2 ms`); nearby 5G Wi-Fi should be `1–3 ms`. High jitter here points to Wi-Fi contention/overload on the child node -> connect desktops/NAS via Cat6 Ethernet.
2. **Segment 2 — Host -> Main Router**: Isolates the wireless Mesh/repeater backhaul. If Segment 1 is `< 1 ms` but Segment 2 spikes to `50–150 ms` or drops packets, the bottleneck is 100% the wireless backhaul.
3. **Segment 3 — Host -> Public DNS (e.g., `223.5.5.5`)**: Isolates ISP / modem / routing latency.

### Step 4: Proxy, Local App & NAS Self-Check
1. **Proxy / VPN Check (e.g., Clash Verge / Mihomo)**:
   - Check system proxy bypass list (`scutil --proxy`) and active Mihomo connections.
   - Ensure LAN subnets (`192.168.0.0/16`, `10.0.0.0/8`) and local-first apps (NAS desktop clients, LAN remote desktop tools like UU Remote) are bypassed or explicitly set to `DIRECT` at the top of custom rules.
2. **NAS / Smart Storage Slowdown Check**:
   - Distinguish **LAN direct** vs **cloud relay** and check app logs for API response times.
   - If simple status APIs take `> 500 ms` and grow to several seconds, the NAS itself is hung (e.g., stale session after PPPoE switch or background RAID/index load) — reboot the NAS first.
   - For iPhone photo backup stuck at bytes/sec, test uploading a newly recorded local video to rule out iCloud "Optimize Storage" cloud download stalls.

### Step 5: Targeted Optimization & Verification
Apply fixes in strict priority order and re-verify after each change. Consult [mesh-and-nas-pitfalls.md](./references/mesh-and-nas-pitfalls.md) for detailed hardware and RF trade-offs:
1. **Wired First for Stationary Devices**: Connect desktops (Mac mini) and NAS to the nearby router with certified **Cat6 8-wire round cables** (`1000baseT`).
2. **Fix Sticky Clients on Dual-Band Wireless Mesh**: If Apple devices keep sticking to the wrong node and the router lacks a custom RSSI kick threshold, replace wireless Mesh with **Wireless Repeater mode + distinct SSID** (e.g., `_Study`) so living-room devices never hijack the study backhaul.
3. **RF Tuning for Through-Wall Wireless Backhaul**: Prefer **`80MHz` on a clean channel** over `160MHz` during evening congestion (160MHz halves power spectral density and triggers DFS radar scans).
4. **Ultimate Gigabit Upgrade (No Wall Drilling)**: If the user wants full `900+ Mbps` and `< 1 ms` latency across rooms without drilling walls, recommend a **0.9mm transparent invisible fiber kit + gigabit media converters** along baseboards rather than expensive tri-band Mesh routers.

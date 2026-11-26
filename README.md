# Home Network Troubleshooter Skill

一套面向 AI Agent（Antigravity / Claude Code / Codex / Cursor 等）的**家庭千兆宽带、Mesh 组网、NAS 与远程桌面卡顿系统化排障 Skill**。

它把真实家庭网络排障中最容易踩的坑，沉淀为一套**「先全局、再物理层、再分段 Ping、再软件、最后单变量治本」**的 5 步标准决策漏斗，避免盲目调参、反复走弯路。

## 包含内容

```text
skills/home-network-troubleshooter/
├── SKILL.md                              # 核心排障流程、Mermaid 决策树、安全操作铁律
├── scripts/
│   └── diagnose_mac.sh                   # macOS 一键分段诊断脚本（网卡协商 / 分段 Ping / 代理检查）
└── references/
    └── mesh-and-nas-pitfalls.md          # 深度避坑参考（双频 Mesh 粘连、160MHz 陷阱、4 芯百兆线、NAS 与代理分流）
```

## 标准排障决策流程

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

## 快速安装

### 在 Antigravity 中全局安装

```bash
mkdir -p ~/.gemini/config/skills
cp -R skills/home-network-troubleshooter ~/.gemini/config/skills/
```

### 在项目内安装

```bash
mkdir -p .agents/skills
cp -R skills/home-network-troubleshooter .agents/skills/
```

### 手动运行 macOS 一键诊断脚本

```bash
chmod +x skills/home-network-troubleshooter/scripts/diagnose_mac.sh
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh <主路由IP> [子路由IP] [NAS_IP]
# 示例：
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh 192.168.31.1 192.168.31.33 192.168.31.36
```

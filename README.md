# 家庭网络优化提速

一套面向 AI Agent（Antigravity / Claude Code / Codex / Cursor 等）的家庭网络排障 Skill，适用于家庭宽带、Wi-Fi、Mesh、NAS 和远程桌面卡顿。

**启动不需要登录路由器。** 先在有问题的设备上复现，对照本地网关、局域网服务和公网表现，把范围缩到接入、宽带出口、代理或应用。需要确认全家设备实时流量、实际 Mesh 拓扑、WAN 或 QoS 配置，以及需要改路由器设置时，再进后台。

## 包含内容

- `SKILL.md` 免登录诊断、登录条件和复测流程
- `scripts/diagnose_mac.sh` macOS 网卡协商、分段 Ping、代理与路径检查
- `references/mesh-and-nas-pitfalls.md` Mesh 回程、无线频宽、NAS 和代理排查参考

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
# 自动识别默认网关并运行基础诊断
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh
# 已知主路由、子路由或 NAS 地址时，也可以手动指定
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh 192.168.31.1 192.168.31.33 192.168.31.36
```

使用 VPN 时，如果默认路由经过隧道，请填入实际的局域网网关。公网探测会标出所走接口。

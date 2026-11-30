# 家庭网络优化提速

**家里 Wi-Fi 慢、延迟高，或者动不动掉线？** 用 AI 查网速和卡顿原因，看看瓶颈在 Wi-Fi、宽带、代理，还是远程桌面等应用。找到线索后，按实测调整，再用同样的方式复测。

装好 Skill 后，可以直接用这句话开始。

> 帮我优化一下网速。

**启动不需要登录路由器。** AI 先快检当前连接、网关和公网延迟，尽快告诉你测到了什么、下一步优先查哪里。需要确认全家设备实时流量、实际 Mesh 拓扑、WAN 或 QoS 配置，以及需要改路由器设置时，再进后台。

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
# 先看连接、路由、代理和短样本延迟
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh --quick
# 运行完整基础诊断
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh
# 已知主路由、子路由或 NAS 地址时，也可以手动指定
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh 192.168.31.1 192.168.31.33 192.168.31.36
```

使用 VPN 时，如果默认路由经过隧道，请填入实际的局域网网关。公网探测会标出所走接口。

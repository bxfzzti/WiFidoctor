# 家庭网络优化提速

**家里 Wi-Fi 慢、延迟高，或者动不动掉线？** 用 AI 查网速和卡顿原因，看看瓶颈在 Wi-Fi、宽带、代理，还是远程桌面等应用。找到线索后，按实测调整，再用同样的方式复测。

装好 Skill 后，可以直接用这句话开始。

> 帮我优化一下网速。

**启动不需要登录路由器。** AI 先快检当前连接、网关和公网延迟，尽快告诉你测到了什么、下一步优先查哪里。需要确认全家设备实时流量、实际 Mesh 拓扑、WAN 或 QoS 配置，以及需要改路由器设置时，再进后台。

- **在线官网与一键诊断**：**[https://net.dayai.vip](https://net.dayai.vip)**（免装开发工具也能 30 秒生成脱敏诊断结果并附通用 AI 提示词）

## 包含内容

- `PROMPT.md` 面向普通用户的通用 AI 提示词（豆包 / DeepSeek / ChatGPT 等直接可用）
- `skills/home-network-troubleshooter/SKILL.md` 免登录诊断、登录条件和复测流程
- `skills/home-network-troubleshooter/agents/openai.yaml` Skill 中文名称与默认触发描述
- `skills/home-network-troubleshooter/scripts/diagnose_mac.sh` macOS 网卡协商、分段 Ping、代理、Bufferbloat 与路径检查
- `skills/home-network-troubleshooter/scripts/diagnose_win.ps1` Windows PowerShell 一键诊断脚本
- `skills/home-network-troubleshooter/references/mesh-and-nas-pitfalls.md` Mesh 回程、无线频宽、NAS 和代理排查参考
- `skills/home-network-troubleshooter/references/router-and-isp-guide.md` 主流品牌路由、光猫桥接与代理旁路速查表
- `website/` 独立产品官网源码（已适配 Cloudflare Pages 部署至 `https://net.dayai.vip`）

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

### 普通用户 30 秒免安装诊断（CDN 短链）

```bash
# macOS（加 -s -- --quick 可 5 秒快检跳过测速）
curl -fsSL https://net.dayai.vip/mac.sh | bash

# Windows PowerShell
irm https://net.dayai.vip/win.ps1 | iex
```

### 手动运行本地诊断脚本

```bash
# 先看连接、路由、代理和短样本延迟
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh --quick
# 运行完整基础诊断（含 networkQuality 测速）
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh
# 已知主路由、子路由或 NAS 地址时，也可以手动指定
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh 192.168.31.1 192.168.31.33 192.168.31.36
```

使用 VPN 时，如果默认路由经过隧道，请填入实际的局域网网关。公网探测会标出所走接口。

## 独立展示站部署

官网地址：**[https://net.dayai.vip](https://net.dayai.vip)**

详见 [website/README.md](website/README.md)，支持零依赖本地预览或推送 GitHub 后通过 Cloudflare Pages 免费托管。

# WiFidoctor · 家庭网络测速与优化提速

**家里 Wi-Fi 慢、延迟高，或者动不动掉线？** 先用手机或电脑打开 **[https://speedtest.dayai.vip](https://speedtest.dayai.vip)** 3 秒测出国内真实上下行与抖动，再用 AI 分段定位 Wi-Fi、宽带、代理或远程桌面卡顿。找到线索后按实测调整，再用同样方式复测。

装好 Skill 后，可以直接用这句话开始。

> 帮我优化一下网速。

**启动不需要登录路由器。** AI 先给一键测速与自动解读，拿到线索后按需做终端快检或局域网手机扫码测速。需要确认全家设备实时流量、实际 Mesh 拓扑、WAN 或 QoS 配置，以及需要改路由器设置时，再进后台。

- **3 秒实时测速工作台**：**[https://speedtest.dayai.vip](https://speedtest.dayai.vip)**（手机/电脑通用，测完直接出解读并一键复制发给 AI）
- **项目展示官网**：**[https://net.dayai.vip](https://net.dayai.vip)**（附 30 秒终端体检脚本与通用 AI 提示词）

## 包含内容

- `PROMPT.md` 面向普通用户的通用 AI 提示词（豆包 / DeepSeek / ChatGPT 等直接可用）
- `skills/home-network-troubleshooter/SKILL.md` 先测速再定界、登录条件和复测流程
- `skills/home-network-troubleshooter/agents/openai.yaml` Skill 中文名称与默认触发描述
- `skills/home-network-troubleshooter/scripts/diagnose_mac.sh` macOS 网卡协商、分段 Ping、代理、Bufferbloat 与自动结论
- `skills/home-network-troubleshooter/scripts/diagnose_win.ps1` Windows PowerShell 一键诊断脚本（含自动结论）
- `skills/home-network-troubleshooter/scripts/mobile_probe.py` 零依赖局域网手机扫码内网测速与走动抖动探针
- `skills/home-network-troubleshooter/references/mobile-and-speedtest-guide.md` 手机端自检与测速指纹速查表
- `skills/home-network-troubleshooter/references/mesh-and-nas-pitfalls.md` Mesh 回程、无线频宽、NAS 和代理排查参考
- `skills/home-network-troubleshooter/references/router-and-isp-guide.md` 主流品牌路由、光猫桥接与代理旁路速查表
- `website/` 独立产品官网源码（已适配 Cloudflare Pages 部署至 `https://net.dayai.vip`）

## 快速安装

### 一键全局安装（推荐，支持 Antigravity / Claude Code / Codex）

```bash
# macOS / Linux
curl -fsSL https://speedtest.dayai.vip/install.sh | bash
```

```powershell
# Windows PowerShell
irm https://speedtest.dayai.vip/install.ps1 | iex
```

安装完成后新开一个 AI 对话，直接发送 `帮我优化一下网速` 即可触发。

### 手动在项目内安装

```bash
mkdir -p .agents/skills
cp -R skills/home-network-troubleshooter .agents/skills/
```

### 普通用户 30 秒免安装诊断（自动输出三段结论）

```bash
# macOS（加 -s -- --quick 可 5 秒快检跳过测速）
curl -fsSL https://speedtest.dayai.vip/mac.sh | bash

# Windows PowerShell
irm https://speedtest.dayai.vip/win.ps1 | iex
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

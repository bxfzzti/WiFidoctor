# WiFidoctor · 家庭网络测速定界与路由器/Wi-Fi 调优闭环

**家里 Wi-Fi 慢、隔墙断流、延迟飙升，到底该调路由器哪个参数，还是宽带/网线背锅？**  
WiFidoctor 是一套**「只读证据定位 + 路由器参数精准调优 + 同条件复测验收」**的开源排障与优化工具（MIT License）。

装好 Skill 后，可直接向你的 AI 助手说：

> 帮我优化一下网速，我的路由器是【品牌/型号】。

---

## 核心能力：不是只测速，而是「定界 → 调优 → 复测」闭环

1. **端侧与全链路定界**：通过只读本地脚本（macOS / Windows）、手机局域网探针（`mobile_probe.py`）和任一网页测速结果，区分 4 芯百兆线（`100baseTX`）、2.4GHz 粘连、DFS 雷达退避、双频无线 Mesh 互抢、Bufferbloat 排队拥塞、代理误劫持与运营商双层 NAT / PCDN 限速。
2. **6 大品牌路由器参数精准优化**：内置**小米/Redmi、华硕 ASUS、TP-Link、华为/荣耀、中兴、OpenWrt** 精确后台入口与高频调优矩阵：
   - **频宽与信道优化**：`80MHz` vs `160MHz` 穿墙信噪比权衡、避开 DFS 雷达信道（52–144）国内优先固定高功率 `149`（次选 `36`）、拆分「双频合一」防手机粘在 2.4GHz；
   - **Mesh 与多路由拓扑**：何时拆双频无线 Mesh 改独立 SSID 无线中继、避开单买三频路由大坑、何时拉 ¥150 隐形光纤有线回程；
   - **QoS / Bufferbloat 治理**：路由限速（实测上行 85%–90%）与 OpenWrt SQM (`cake`) 压低负载延迟；
   - **代理旁路与双层 NAT 护栏**：局域网 CIDR 与网盘/远程桌面 `DIRECT` 放行，未核实光猫桥接与宽带账号前绝不盲改 PPPoE。
3. **为什么不索要路由器密码全自动改配置？**  
   对消费级家用路由器，盲目通过未公开接口或远程重置路由器极易造成用户断网锁死且暴露管理员口令/宽带账密。因此 WiFidoctor 采用**「精确品牌菜单指路 + 路由器后台截图导游 + OpenWrt 可审阅 CLI 命令」**三合一模式，改前记录原值、每次只改 1 项、同位置复测验收、变差立即回退（详见 [SECURITY.md](./SECURITY.md)）。

---

## 安装方式（安全、透明、可先审阅源码）

### 方式 1：推荐 — `git clone` 零远程管道安装

先拉取并审阅仓库源码，再把 Skill 目录复制到对应 AI 工具目录：

```bash
git clone https://github.com/bxfzzti/WiFidoctor.git
cd WiFidoctor

# 安装到 Antigravity / Gemini
mkdir -p ~/.gemini/config/skills
cp -R skills/home-network-troubleshooter ~/.gemini/config/skills/

# 如果使用 Claude Code / Codex，可一并复制（或仅装到当前项目 .agents/skills/）
# cp -R skills/home-network-troubleshooter ~/.claude/skills/
# cp -R skills/home-network-troubleshooter ~/.codex/skills/
```

### 方式 2：先下载安装脚本审阅，再执行（GitHub Raw）

```bash
# macOS / Linux（无需预装 git，支持 --target gemini|claude|codex|all|project，建议先审阅再运行）
curl -fsSL https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/scripts/install.sh -o /tmp/wifidoctor_install.sh
less /tmp/wifidoctor_install.sh
bash /tmp/wifidoctor_install.sh
```

```powershell
# Windows PowerShell（先保存审阅后再执行）
irm https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/scripts/install.ps1 -OutFile $env:TEMP\wifidoctor_install.ps1
notepad $env:TEMP\wifidoctor_install.ps1
& $env:TEMP\wifidoctor_install.ps1
```

---

## 30 秒只读本机诊断脚本（免装 Skill 也可直接跑）

所有脚本均为**纯只读查询**，不会修改你的任何网卡、DNS 或路由器设置，且自动脱敏公网 IPv6 后缀、traceroute 末段与 `--lan` 扫描 MAC 后缀（可先打开源码文件审阅）：

```bash
# macOS：直接克隆后运行（--quick 可 5 秒跳过测速，--watch 30 抓 P95/P99 尾延迟，--lan 扫在线设备）
./skills/home-network-troubleshooter/scripts/diagnose_mac.sh --quick

# 或从 GitHub Raw 下载审阅后运行
curl -fsSL https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/skills/home-network-troubleshooter/scripts/diagnose_mac.sh -o /tmp/diagnose_mac.sh
bash /tmp/diagnose_mac.sh --quick
```

```powershell
# Windows PowerShell：下载审阅后运行（支持 -Quick / -Watch 30 / -Lan）
irm https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/skills/home-network-troubleshooter/scripts/diagnose_win.ps1 -OutFile $env:TEMP\diagnose_win.ps1
powershell -ExecutionPolicy Bypass -File $env:TEMP\diagnose_win.ps1 -Quick
```

---

## 仓库目录结构

- `skills/home-network-troubleshooter/SKILL.md` — 诊断定界、路由器调优矩阵与复测闭环指令
- `skills/home-network-troubleshooter/agents/openai.yaml` — Skill 显示名称与默认触发描述
- `skills/home-network-troubleshooter/scripts/diagnose_mac.sh` — macOS 网卡协商、分段 Ping、DNS/IPv6/MTU/NAT 与自动结论
- `skills/home-network-troubleshooter/scripts/diagnose_win.ps1` — Windows PowerShell 只读诊断脚本（含 TCP Auto-Tuning/EEE/限速服务检查）
- `skills/home-network-troubleshooter/scripts/mobile_probe.py` — 零第三方依赖局域网手机扫码内网测速探针
- `skills/home-network-troubleshooter/references/router-and-isp-guide.md` — 6 大品牌路由器参数调优、光猫坑位、代理旁路与运营商报修证据单
- `skills/home-network-troubleshooter/references/mesh-and-nas-pitfalls.md` — 双频 Mesh vs 无线中继、80/160MHz、隐形光纤与 NAS/远程桌面排查
- `skills/home-network-troubleshooter/references/mobile-and-speedtest-guide.md` — 手机端自检清单、多测速工具对比与特征速查
- `scripts/install.sh` / `scripts/install.ps1` — 公开可审计的 GitHub 安装脚本
- `web/` — 可选配套测速工作台（Cloudflare Worker）完整开源代码与 Vitest 单测
- `PROMPT.md` — 面向网页/手机 AI（豆包 / DeepSeek / ChatGPT / Kimi）的通用提示词
- `SECURITY.md` — 安全边界、只读承诺与隐私数据流说明
- `LICENSE` — MIT License

---

## 关于测速入口与可选开源配套工作台（完全可替代）

WiFidoctor **不绑定任何特定测速网站**。你可以随时使用中科大 `https://test.ustc.edu.cn`、`https://www.speedtest.net`、`https://fast.com`、`https://speed.cloudflare.com`、全球网测/花瓣测速，或纯本机脚本完成整套排障与路由优化。

同时，本仓库在 [`web/`](./web) 目录下开源了一个同作者维护的轻量配套测速页 **[https://speedtest.dayai.vip](https://speedtest.dayai.vip)**（可自行用 `web/` 源码部署到自己的 Cloudflare Workers）：
- **无状态零存储**：无数据库、无 KV/D1、无 Cookie、无第三方统计，服务端日志仅记录 `method/path/status`。
- **`/api/meta` 透明性**：仅在边缘侧返回脱敏后的 IP（`.xxx` / `:xxxx:xxxx`）、城市与运营商名，用于页面展示出口归属与判断代理分流，不做任何保存。
- **浏览器直连公共 CDN**：下载与上传压测均直接由用户浏览器向前端源码公开列出的公共边缘节点发起，测速流量不经 `dayai.vip` 中转。
- 若国内直连 GitHub Raw 较慢，`https://speedtest.dayai.vip/{mac.sh,win.ps1,install.sh,install.ps1}` 亦同步托管与本仓库逐字节一致的脚本镜像（推荐优先使用 GitHub 源）。

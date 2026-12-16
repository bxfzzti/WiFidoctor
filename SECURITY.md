# 安全与隐私说明 (Security & Privacy)

本文档说明 **WiFidoctor**（`bxfzzti/WiFidoctor`）仓库、本机诊断脚本以及可选配套测速站点 `https://speedtest.dayai.vip` 的所有权、权限边界、数据流向与可审计性。

---

## 1. 仓库与配套测速站归属

- **同一作者与开源许可**：`bxfzzti/WiFidoctor` 仓库与可选配套测速站点 `https://speedtest.dayai.vip` 均由同一维护者（`bxfzzti`）在 **MIT License** 下维护。
- **Web 源码完全公开**：`speedtest.dayai.vip` 运行的 Cloudflare Worker 完整源码（路由、IP 脱敏逻辑、前端页面与 Vitest 单测）全部托管在本仓库 [`web/`](./web) 目录中，欢迎随时审阅源码或使用自己的 Cloudflare 账号独立部署。

---

## 2. 安装方式与可执行代码审计

为避免“盲信远程管道执行（`curl | bash` / `irm | iex`）”风险，本仓库明确推荐以下安装优先级：

1. **首选（零远程管道执行）**：直接 `git clone https://github.com/bxfzzti/WiFidoctor.git`，阅读源码后复制 `skills/home-network-troubleshooter` 到本地 Skill 目录。
2. **次选（GitHub 公开安装脚本，先下载审阅再运行）**：安装器源码公开保存在仓库 [`scripts/install.sh`](./scripts/install.sh) 与 [`scripts/install.ps1`](./scripts/install.ps1) 中，仅从本 GitHub 仓库拉取目录并复制到本地 AI 工具的 Skills 目录（`~/.gemini/config/skills`、`~/.claude/skills`、`~/.codex/skills`），不修改系统环境变量、不安装常驻守护进程或隐藏服务。
3. **备用镜像**：`https://speedtest.dayai.vip/{install.sh,install.ps1,mac.sh,win.ps1}` 与 GitHub 仓库对应脚本保持内容逐字节同步，仅作 GitHub Raw 不可达时的备用镜像；所有主文档与脚本提示优先指向 GitHub 源。

---

## 3. 本机诊断脚本的只读承诺

仓库内 3 个本地诊断脚本（`diagnose_mac.sh`、`diagnose_win.ps1`、`mobile_probe.py`）均遵守以下边界：

- **纯只读（Read-Only）**：仅调用系统原生查询命令（如 `ifconfig`、`route`、`networksetup`、`scutil --dns`、`scutil --proxy`、`system_profiler`、`ping`/`ping6`、`traceroute`/`tracert`、`netsh`、`Get-NetAdapter`、`arp -an` / `Get-NetNeighbor`），**不会修改网卡、DNS、代理、防火墙或路由器配置**。
- **不采集凭据**：不读取、不上传任何 Wi-Fi 密码、路由器后台密码、PPPoE 账号密码、代理订阅链接或 SSH 私钥。
- **隐私自动脱敏**：输出报告前自动隐藏公网 IPv6 后缀（`xxxx:xxxx:xxxx:xxxx`）、公网 traceroute 末段（`x.x.x.xxx`）以及 `--lan` 扫描到的设备 MAC 后三段（`xx:xx:xx`）。
- **零外部静默回传**：脚本仅将结果打印到你的本地终端或写入系统临时目录的局域网探针结果 `home_net_mobile_probe.json`（macOS/Linux 在 `/tmp`，Windows 在 `%TEMP%`），不会主动向作者或任何第三方服务器上报诊断报告。

---

## 4. 配套测速站 `speedtest.dayai.vip` 数据流与隐私说明

如果你选择使用本仓库可选配套站点 `https://speedtest.dayai.vip`（而非 `test.ustc.edu.cn`、`speedtest.net`、`fast.com` 等第三方测速站），其实际网络请求如下，完全对应 [`web/src/index.ts`](./web/src/index.ts) 与 [`web/src/ui.ts`](./web/src/ui.ts)：

1. **无状态服务端（Stateless Worker）与响应安全头**：
   - 无数据库、无 Cloudflare KV / D1 / R2、无账号系统；聚合访问量仅使用 Cloudflare 无 Cookie 的 Web Analytics。
   - 服务端日志仅记录 `method`、`path`、`status` 三项，不记录客户端完整 IP、User-Agent 或测速结果。
   - 所有响应均附带 `X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer`、`X-Frame-Options: DENY`、`Permissions-Policy` 安全响应头（HTML 主页同时下发 `Content-Security-Policy` 限制脚本/连接边界）；静态边缘缓存按构建版本键隔离并采用弱 `ETag`（兼容边缘压缩与 `304` 协商）。
   - **可持续运维与广告边界**：当前版本未加载任何第三方广告脚本；若后续主站 `dayai.vip` 通过 Google AdSense 审核并启用克制的静态展示位，亦仅会在**测速完成后的固定区域懒加载**（不放弹窗、不干扰测速读数），并在 `/privacy` 与 `https://dayai.vip/privacy/` 透明披露。
2. **`GET / HEAD /api/meta` 的真实用途**：
   - 仅利用 Cloudflare 边缘节点自带的 `request.cf` 与 `CF-Connecting-IP` 头，实时计算并返回脱敏后的 `ipMasked`（IPv4 末位脱敏为 `.xxx`，IPv6 末段脱敏为 `:xxxx:xxxx`）、出口节点 `colo`、城市、ASN 与运营商名称，用于在页面端自动识别宽带归属运营商与代理分流提示，**服务端不做任何落盘保存**。
3. **测速流量直连公共节点（不经 `dayai.vip` 中转）**：
   - 实际下行并发测试、单线程测试与上行 POST 压测均在**你的浏览器内**直接向前端源码公开列出的国内/公共 CDN 边缘节点发起，`dayai.vip` 仅静态下发 HTML/JS，不代理、不解密、不经过你的测速数据包。
   - **完全可替代**：WiFidoctor Skill 不绑定任何特定测速站。你可以随时使用中科大 `test.ustc.edu.cn`、`speedtest.net`、`fast.com` 或纯本机 `--speed` / `mobile_probe.py` 完成全套排障与路由调优。

---

## 5. 路由器调优的安全边界

对于消费级家用路由器（小米/Redmi、华为/荣耀、TP-Link、华硕、中兴等），WiFidoctor **刻意不向用户索要路由器后台密码，也不在未确认前擅自远程改写路由器配置**，原因如下：

- **防止断网锁死（Brick/Lockout Prevention）**：盲目修改 PPPoE、VLAN、无线中继或重置当前依赖上网的子路由，极易导致用户立刻失联且无法远程恢复；
- **保护家庭敏感凭据**：避免宽带拨号账密、路由器管理员密码或代理节点订阅在 AI 对话上下文中暴露。

因此，WiFidoctor 采用更安全可控的三重优化闭环：
1. **品牌精确菜单指路**：根据 [router-and-isp-guide.md](./skills/home-network-troubleshooter/references/router-and-isp-guide.md) 给出对应品牌的具体入口与参数目标值（如 5GHz `80MHz`、固定非 DFS 信道、拆双频合一、QoS/智能限速、LAN 代理旁路）；
2. **后台截图导游**：用户直接发送路由器后台页面截图，AI 识别当前参数并圈出只需修改的那 1 个开关，用户自己手点生效；
3. **OpenWrt / SSH 审阅模式**：仅在用户明确告知使用 OpenWrt/Merlin 并主动请求命令行时，生成可先审阅再由用户亲自执行的 UCI / SQM 配置命令（修改前先记录原值，改后同条件复测验证，变差即回退）。

---

## 6. 漏洞与安全问题反馈

如在脚本、网页端或文档中发现任何安全隐患、越权行为或隐私脱敏遗漏，请直接在 [GitHub Issues](https://github.com/bxfzzti/WiFidoctor/issues) 提交说明。

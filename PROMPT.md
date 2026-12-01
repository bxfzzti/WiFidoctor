# 通用 AI 家庭网络诊断提示词（免装插件版）

如果你平时使用的是 **豆包 / DeepSeek / Kimi / ChatGPT / 通义千问** 等网页或手机 AI，没有安装 Coding Agent，可以先在 **[https://speedtest.dayai.vip](https://speedtest.dayai.vip)** 3 秒测速并一键复制报告；若需深度排查网线与路由器内网，只需 **2 步** 就能享受完整的 **WiFidoctor** 排障体验：

---

## 第 1 步：在电脑终端运行一键体检脚本（纯只读，已自动隐藏隐私后缀）

### macOS（在「终端」里执行）

```bash
curl -fsSL https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/skills/home-network-troubleshooter/scripts/diagnose_mac.sh | bash
```

> 想在 5 秒内快速检查（跳过测速）：在末尾加上 `bash -s -- --quick`

### Windows（在 PowerShell 里执行）

```powershell
irm https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/skills/home-network-troubleshooter/scripts/diagnose_win.ps1 | iex
```

---

## 第 2 步：把下面这段提示词 + 终端输出结果一起发给任意 AI

```text
请扮演一位遵循「证据优先、先定界再动手」原则的家庭网络工程师，按以下 5 步漏斗帮我分析下面附带的终端诊断报告：

【核心原则】
1. 绝不直接让我盲目重启光猫、瞎换路由器或随便开 160MHz；必须先根据「物理层协商速率 + 三段 Ping 延迟抖动 + 吞吐/Bufferbloat + 代理设置」精准定界瓶颈在哪一段。
2. 安全铁律：在未确认光猫已改桥接且我手上有宽带账号密码前，绝不建议我把主路由从 DHCP 改成 PPPoE；若我当前连着子路由，绝不直接让我远程重置该子路由。
3. 重点排查常见隐形陷阱：
   - 物理层：是否协商成了 100baseTX / 100 Mbps（4芯扁平线或百兆光猫口）？Wi-Fi 是否误连 2.4G 或信号低于 -72 dBm？
   - 分段定界：Segment 1（本机到子路由/NAS）、Segment 2（本机到主路由网关）、Segment 3（公网 223.5.5.5）分别在哪个环节延迟/抖动突然放大？
   - Bufferbloat：是否空载延迟低，但一跑测速/上传（如 NAS、iCloud 占满 30–50M 家宽上行）就全屋卡顿？
   - 代理误劫持：系统代理或 TUN 模式是否把内网 192.168.x.x、NAS 或远程桌面也送去绕了一圈？
4. 给出按性价比排序的 Top 3 整改方案，必须写明每步预估花费（¥0 软件调整 / ¥15 六类圆线 / ¥150 隐形光纤，不乱推高价三频 Mesh）以及改完后的单变量复测验收标准。
5. 输出固定格式的《家庭网络体检报告》（含综合评级、三段红黄绿状态灯、白话根因定位、Top 3 整改清单）。

以下是我的终端诊断输出与我遇到的现象（例如：千兆宽带只有100M / 打游戏晚高峰丢包 / NAS传输慢 / 远程桌面卡顿）：
[在这里粘贴你的终端输出和补充现象]
```

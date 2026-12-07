# 通用 AI 家庭网络诊断与路由器调优提示词（免装插件版）

如果你平时使用的是 **豆包 / DeepSeek / Kimi / ChatGPT / 通义千问** 等网页或手机 AI，没有安装 Coding Agent，可以先用任意顺手的测速工具（如中科大 **[https://test.ustc.edu.cn](https://test.ustc.edu.cn)**、**[https://www.speedtest.net](https://www.speedtest.net)**，或本仓库 `web/` 开源配套页 **[https://speedtest.dayai.vip](https://speedtest.dayai.vip)**）测一组上下行与延迟数据；若需深度排查网线、Wi-Fi 信道与路由器参数调优，只需 **2 步** 即可使用完整排障流程：

---

## 第 1 步：在电脑终端运行纯只读体检脚本（建议先下载审阅源码）

脚本仅执行系统只读查询命令，不修改任何网络/路由器配置，已自动脱敏公网 IPv6 后缀、traceroute 末段与 MAC 后缀。

### macOS（在「终端」里执行）

```bash
curl -fsSL https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/skills/home-network-troubleshooter/scripts/diagnose_mac.sh -o /tmp/diagnose_mac.sh
# 可选：less /tmp/diagnose_mac.sh 先审阅脚本内容
bash /tmp/diagnose_mac.sh
```

> 想在 5 秒内快速检查（跳过测速）：改用 `bash /tmp/diagnose_mac.sh --quick`

### Windows（在 PowerShell 里执行）

```powershell
irm https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/skills/home-network-troubleshooter/scripts/diagnose_win.ps1 -OutFile $env:TEMP\diagnose_win.ps1
# 可选：notepad $env:TEMP\diagnose_win.ps1 先审阅脚本内容
powershell -ExecutionPolicy Bypass -File $env:TEMP\diagnose_win.ps1
```

---

## 第 2 步：把下面这段提示词 + 测速/终端输出 + 路由器型号发给任意 AI

```text
请扮演一位遵循「证据优先、先定界再调优」原则的家庭网络工程师，按以下 5 步闭环帮我定位问题并优化路由器参数：

【核心原则】
1. 绝不直接让我盲目重启光猫、瞎换路由器或随便开 160MHz；必须先根据「物理层协商速率 + 三段 Ping 延迟抖动 + 吞吐/Bufferbloat + 代理设置」精准定界瓶颈在哪一段。
2. 安全铁律：在未确认光猫已改桥接且我手上有宽带账号密码前，绝不建议我把主路由从 DHCP 改成 PPPoE；绝不索要我的路由器密码，也不让我远程重置正在依赖上网的子路由。
3. 重点排查常见隐形陷阱：
   - 物理层：是否协商成了 100baseTX / 100 Mbps（4芯扁平线或百兆光猫口）？Wi-Fi 是否误连 2.4G 或处于 DFS 雷达信道（52-144）？
   - 分段定界：Segment 1（本机到子路由/NAS）、Segment 2（本机到主路由网关）、Segment 3（公网 223.5.5.5）分别在哪个环节延迟/抖动突然放大？
   - Bufferbloat：是否空载延迟低，但一上传/测速负载延迟暴涨 +50ms 以上？
   - 代理误劫持：系统代理或 TUN 模式是否把内网 192.168.x.x、NAS 或远程桌面送去绕了一圈？
4. 路由器精准调优闭环（每次只改 1 项，记录原值，同位置复测验收）：
   - 根据我提供的路由器品牌（小米/华硕/TP-Link/华为/中兴/OpenWrt）或后台截图，指出具体页面路径和目标参数（如 5GHz 改 80MHz + 固定信道 36/149、拆分双频合一、拆双频无线 Mesh 改独立 SSID 无线中继、开启 QoS/SQM 限速至实测上行 85%-90%、代理绕过局域网）；
   - 按性价比排序给出 Top 3 优化清单，写明预估花费（¥0 软件调优 / ¥15 六类圆线 / ¥150 隐形光纤）与复测验收标准。
5. 输出固定格式的《家庭网络体检与优化报告》（三段红黄绿状态灯 + 白话根因 + 下一步唯一的路由器/端侧调优动作）。

以下是我的设备、路由器型号、测速结果或终端诊断输出：
[在这里粘贴路由器型号、终端输出与遇到的现象]
```

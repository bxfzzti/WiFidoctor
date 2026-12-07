# WiFidoctor Speedtest Web Worker (`speedtest.dayai.vip` 开源源码)

本目录是 **[https://speedtest.dayai.vip](https://speedtest.dayai.vip)** 运行的完整 Cloudflare Worker 源码与单元测试（MIT License），公开托管于此以便安全审计或自行部署。

## 架构与隐私设计

- **无状态静态服务（`src/index.ts`）**：无数据库、无 KV / D1 / R2、无 Cookie、无第三方统计埋点；`console.log` 仅记录 `method`、`path`、`status`。
- **`GET /api/meta`**：仅实时读取 Cloudflare 边缘节点的 `request.cf` 与 `CF-Connecting-IP`，脱敏掩码后（IPv4 末段改为 `.xxx`，IPv6 末段改为 `:xxxx:xxxx`）返回给前端显示宽带归属运营商，不在服务端落盘保存。
- **浏览器直连公共 CDN 测速（`src/ui.ts`）**：点击「开始测速」后，所有并发下载与上行压测请求均直接从用户浏览器发往前端源码中公开列出的公共边缘节点，测速流量不经 `dayai.vip` 中转或代理。
- **脚本同步镜像（`src/scripts.ts`）**：仅作本仓库 `scripts/` 与 `skills/home-network-troubleshooter/scripts/` 的内容同步镜像。

## 本地运行与测试

```bash
npm install
npm run typecheck
npm test
```

## 自行部署到 Cloudflare Workers

```bash
cp cloudflare.config.example.ts cloudflare.config.ts
# 将 cloudflare.config.ts 中的 YOUR_CLOUDFLARE_ACCOUNT_ID 与 domains 替换为你的配置
npm run dev     # 本地调试
npm run deploy  # 部署上线
```

# NetDoctor · 独立官网部署与自定义指南

`website/` 是一个**零框架、零构建依赖**的纯静态网站，设计语言参照 `mirra.qust.me`，已适配发布到 **`https://net.dayai.vip`**（基于 **Cloudflare Pages** 免费无限流量 + 自动 HTTPS + 国内友好脚本 CDN）。

## 1. 本地预览（3 秒查看效果）

在当前仓库根目录执行：

```bash
python3 -m http.server 8080 --directory website
```

然后在浏览器打开：`http://127.0.0.1:8080`

## 2. 上线到 Cloudflare Pages（免费无限流量 + 自动 HTTPS）

1. 将本地仓库修改提交并 `git push` 到 GitHub `bxfzzti/home-network-troubleshooter-skill`。
2. 登录 Cloudflare 控制台 → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，选择本仓库。
3. 填写构建配置：
   - **Framework preset**: `None`
   - **Build command**: 留空
   - **Build output directory**: `website`
4. 部署成功后，进入项目的 **Custom domains**，添加 **`net.dayai.vip`**，Cloudflare 会自动签发 HTTPS 证书并同步生效。

## 3. 线上脚本短链

部署后即可直接通过自定义域名分发跨平台诊断脚本（避免访问 `raw.githubusercontent.com` 超时）：

- **macOS**：`curl -fsSL https://net.dayai.vip/mac.sh | bash`
- **Windows**：`irm https://net.dayai.vip/win.ps1 | iex`

## 4. 个性化修改

- 如需更改产品名称或品牌标识，搜索替换 `index.html`、`en/index.html` 中的 `NetDoctor` 即可。
- 如需补充你自己的社交媒体链接（小红书号/主页），直接编辑页面底部 `<footer>` 中的 `.footer-links`。

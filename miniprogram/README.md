# WiFidoctor 微信小程序上线清单

本目录为 `WiFidoctor` 的原生微信小程序版本，与网页版共享同一诊断真源 `web/src/logic.ts`，并额外利用微信原生 API（`wx.getConnectedWifi`）直接识别手机当前 Wi-Fi **2.4GHz / 5GHz 频段、信号强度与 AP 漫游 BSSID**。

---

## 1. 上线前置准备（微信公众平台 `mp.weixin.qq.com`）

1. **账号与类目**：
   - 个人主体即可注册（免 300 元认证费）；推荐服务类目：**`工具 → 效率`** 或 **`工具 → 信息查询`**。
2. **小程序 ICP 备案（强制前置，5–20 工作日，建议尽早提交）**：
   - 入口：`设置 → 小程序备案`。
   - 业务备注参考：`个人家庭网络带宽与 Wi-Fi 频段测速体检工具，纯本地测速与路由器参数科普参考，不涉及社交、交易与信息发布`。
3. **配置服务器合法域名（上线必填）**：
   - 入口：`开发管理 → 开发设置 → 服务器域名`，按类别粘贴以下已具备国内 ICP 备案的公共 CDN 域名（若未来 `dayai.vip` 完成国内 ICP 备案，也可按需追加）：
   - **`request` 合法域名**：
     - `https://cdn.npmmirror.com`
     - `https://s4.zstatic.net`
     - `https://mbd.baidu.com`
   - **`downloadFile` 合法域名**：
     - `https://lf3-cdn-tos.bytegoofy.com`
     - `https://gw.alipayobjects.com`
     - `https://img.pddpic.com`
     - `https://cdn.npmmirror.com`
4. **用户隐私保护指引**：
   - 入口：`设置 → 服务内容声明 → 用户隐私保护指引`。
   - 如实勾选以下 3 项（均仅在用户主动点击按钮时触发）：
     - `剪贴板`（用于「复制完整体检报告」）
     - `相册（仅写入）权限`（用于「保存成绩单」图片）
     - `获取 Wi-Fi 列表/已连接 Wi-Fi 信息`（用于用户主动点击「读 2.4G/5G」识别当前频段）

---

## 2. 零 IDE 自动化预检、预览与上传（`miniprogram-ci`）

1. 在 `mp.weixin.qq.com → 开发管理 → 开发设置 → 小程序代码上传`：
   - 下载私钥保存为仓库根目录 `private.<AppID>.key`（已被 `.gitignore` 忽略，**严禁提交 Git**）；
   - 将当前电脑公网出口 IP 加入**代码上传 IP 白名单**。
2. 在仓库根目录复制 `.env.example` 为 `.env`，填入真实 `WECHAT_APPID` 与 `WECHAT_PRIVATE_KEY_PATH`。
3. 执行标准发布三步曲：
   ```bash
   # 1. 同步 web/src/logic.ts -> miniprogram/utils/logic.js
   npm run sync:mp

   # 2. 全套合规与兼容性门禁（同步校验 + 单测 + ES2018/WXSS/WXML外链/私钥防泄漏）
   npm run mp:check

   # 3. 首次安装 miniprogram-ci 后，生成真机预览二维码或直接上传开发版本
   npm install
   npm run mp:preview   # 生成 .mp-preview-qrcode.jpg 手机扫码体验
   npm run mp:upload    # 上传到微信后台版本管理，设体验版验机后提审
   ```

---

## 3. 流量变现（微信原生流量主）
- 累计独立访客（UV）达到 500 后，在微信公众平台开通**流量主**并创建 Banner 广告位 `adunit-xxxxxxxxxxxxxxxx`。
- 将 ID 填入 `miniprogram/utils/endpoints.js` 的 `AD_UNIT_ID`，重新运行 `npm run mp:upload` 即可在结果区最底部克制展示微信原生广告（未填写前自动隐藏）。

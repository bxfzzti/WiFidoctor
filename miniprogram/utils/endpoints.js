// Centralized China-ICP-filed CDN endpoints for WeChat Mini Program legal domain whitelist.
// Register the corresponding hostnames in mp.weixin.qq.com -> 开发管理 -> 开发设置 -> 服务器域名:
//   request 合法域名:
//     https://cdn.npmmirror.com
//     https://s4.zstatic.net
//     https://mbd.baidu.com
//   downloadFile 合法域名:
//     https://lf3-cdn-tos.bytegoofy.com
//     https://gw.alipayobjects.com
//     https://img.pddpic.com
//     https://cdn.npmmirror.com

const PING_URLS = [
  'https://cdn.npmmirror.com/packages/is-odd/3.0.1/is-odd-3.0.1.tgz',
  'https://s4.zstatic.net/ajax/libs/normalize/8.0.1/normalize.min.css',
];

const DL_URLS = [
  'https://lf3-cdn-tos.bytegoofy.com/obj/douyin-pc-client/7044145585217083655/releases/8293088/1.0.8/win32-ia32/douyin-v1.0.8-win32-ia32-douyin.exe',
  'https://gw.alipayobjects.com/os/lib/monaco-editor/0.45.0/min/vs/editor/editor.main.js',
  'https://img.pddpic.com/a/i/10000000-0000-0000-0000-000000000000.png',
  'https://cdn.npmmirror.com/packages/typescript/5.7.2/typescript-5.7.2.tgz',
];

const UP_URL = 'https://mbd.baidu.com/ztbox?action=zpblog';

// Fill in your WeChat Traffic Master (流量主) adunit ID after reaching 500 cumulative UV,
// e.g. 'adunit-xxxxxxxxxxxxxxxx'. Leave empty to keep ad slot hidden cleanly.
const AD_UNIT_ID = '';

const LEGAL_DOMAINS = {
  request: [
    'https://cdn.npmmirror.com',
    'https://s4.zstatic.net',
    'https://mbd.baidu.com',
  ],
  downloadFile: [
    'https://lf3-cdn-tos.bytegoofy.com',
    'https://gw.alipayobjects.com',
    'https://img.pddpic.com',
    'https://cdn.npmmirror.com',
  ],
};

module.exports = {
  PING_URLS,
  DL_URLS,
  UP_URL,
  AD_UNIT_ID,
  LEGAL_DOMAINS,
};

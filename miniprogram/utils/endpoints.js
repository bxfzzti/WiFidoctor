// Centralized China-ICP-filed endpoints for WeChat Mini Program legal domain whitelist.
// Register the corresponding hostnames in mp.weixin.qq.com -> 开发管理 -> 开发设置 -> 服务器域名:
//   request 合法域名:
//     https://speed-api.dayai.vip
//     https://cdn.npmmirror.com
//     https://s4.zstatic.net
//     https://mbd.baidu.com
//   downloadFile 合法域名:
//     https://gw.alipayobjects.com
//     https://cdn.npmmirror.com
//     https://lf3-cdn-tos.bytegoofy.com

const SPEED_API_BASE = 'https://speed-api.dayai.vip';

const PING_URLS = [
  'https://cdn.npmmirror.com/packages/is-odd/3.0.1/is-odd-3.0.1.tgz',
  'https://s4.zstatic.net/ajax/libs/normalize/8.0.1/normalize.min.css',
];

// Verified large files on China-ICP-filed CDNs.
// IMPORTANT: Never append random ?r= query strings to these URLs — Alipay/Aliyun CDNs
// treat query strings as part of the cache key and fall back to slow origin MISS.
// Instead, use clean URLs + 4KB-aligned HTTP Range headers (verified 206 HIT TCP_MEM_HIT).
const DL_SOURCES = {
  alipay: {
    id: 'alipay',
    url: 'https://gw.alipayobjects.com/os/volans-demo/93211a67-0eed-40ff-8a48-f6c137a88781/MiniProgramStudio-3.1.3.exe',
    size: 175882704,
    chunk: 33554432, // 32 MB self-cleaning chunk (completes & unlinks temp file cleanly; 1% = 335 KB)
    singleChunk: 67108864, // 64 MB for continuous single -> multi slot 0
  },
  npm: {
    id: 'npm',
    url: 'https://cdn.npmmirror.com/packages/monaco-editor/0.52.2/monaco-editor-0.52.2.tgz',
    size: 18441599,
    chunk: 14680064, // 14 MB (fallback source)
  },
  bytegoofy: {
    id: 'bytegoofy',
    url: 'https://lf3-cdn-tos.bytegoofy.com/obj/douyin-pc-client/7044145585217083655/releases/8293088/1.0.8/win32-ia32/douyin-v1.0.8-win32-ia32-douyin.exe',
    size: 73815928,
    chunk: 33554432, // 32 MB self-cleaning chunk (completes & unlinks temp file cleanly; 1% = 335 KB)
  },
};

// Unique origins list (for fallback & tests)
const DL_URLS = [
  DL_SOURCES.alipay.url,
  DL_SOURCES.npm.url,
  DL_SOURCES.bytegoofy.url,
];

// 6-stream zero-respawn large-file pool (3x Alipay 110MB + 3x ByteDance 67MB):
// - Zero mid-test 14MB file completion/reconnect storms during the 5s steady window
// - Strictly <= 3 connections/host (below iOS NSURLSession cap) & 6+1=7 total tasks (< WeChat 10-task cap)
// - Saturates 1000 Mbps fiber broadband (~943.5 ± 0.3 Mbps verified on gigabit)
const DL_POOL = [
  DL_SOURCES.alipay,
  DL_SOURCES.bytegoofy,
  DL_SOURCES.alipay,
  DL_SOURCES.bytegoofy,
  DL_SOURCES.alipay,
  DL_SOURCES.bytegoofy,
];

// Primary self-hosted Beijing 200M upload sink (server-verified receivedBytes, zero false inflation)
const UP_PRIMARY_URL = SPEED_API_BASE + '/api/upload';
// Automatic fallback if self-hosted endpoint is temporarily unreachable
const UP_FALLBACK_URL = 'https://mbd.baidu.com/ztbox?action=zpblog';
const UP_URL = UP_PRIMARY_URL;

const META_URL = SPEED_API_BASE + '/api/meta';
const REPORT_URL = SPEED_API_BASE + '/api/report';

// Fill in your WeChat Traffic Master (流量主) adunit ID after reaching 500 cumulative UV,
// e.g. 'adunit-xxxxxxxxxxxxxxxx'. Leave empty to keep ad slot hidden cleanly.
const AD_UNIT_ID = '';

const LEGAL_DOMAINS = {
  request: [
    'https://speed-api.dayai.vip',
    'https://cdn.npmmirror.com',
    'https://s4.zstatic.net',
    'https://mbd.baidu.com',
  ],
  downloadFile: [
    'https://gw.alipayobjects.com',
    'https://cdn.npmmirror.com',
    'https://lf3-cdn-tos.bytegoofy.com',
  ],
};

module.exports = {
  SPEED_API_BASE,
  PING_URLS,
  DL_SOURCES,
  DL_URLS,
  DL_POOL,
  UP_PRIMARY_URL,
  UP_FALLBACK_URL,
  UP_URL,
  META_URL,
  REPORT_URL,
  AD_UNIT_ID,
  LEGAL_DOMAINS,
};

#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function loadEnvFile() {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, exts, out);
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

function runPreflight(mode) {
  // 1. Ensure miniprogram/utils/logic.js is synced with web/src/logic.ts
  execFileSync(process.execPath, [path.join(rootDir, 'scripts', 'sync-mp-core.mjs'), '--check'], {
    stdio: 'inherit',
  });

  // 2. Run Mini Program unit & parity tests
  execFileSync(process.execPath, ['--test', path.join(rootDir, 'scripts', 'mp-logic.test.mjs')], {
    stdio: 'inherit',
  });

  // 3. Validate app.json, project.config.json & page files
  const mpDir = path.join(rootDir, 'miniprogram');
  const appJson = JSON.parse(fs.readFileSync(path.join(mpDir, 'app.json'), 'utf8'));
  const projectConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'project.config.json'), 'utf8'));

  if (!Array.isArray(appJson.pages) || appJson.pages.length === 0) {
    throw new Error('miniprogram/app.json must define at least one page.');
  }
  for (const page of appJson.pages) {
    for (const ext of ['.js', '.wxml', '.wxss', '.json']) {
      const p = path.join(mpDir, page + ext);
      if (!fs.existsSync(p)) {
        throw new Error(`Missing page file: ${path.relative(rootDir, p)}`);
      }
    }
  }

  // 4. Compliance check: no external http(s):// URLs inside WXML templates
  for (const wxml of walkFiles(mpDir, ['.wxml'])) {
    const text = fs.readFileSync(wxml, 'utf8');
    if (/https?:\/\//i.test(text)) {
      throw new Error(`Compliance block: external URL detected in ${path.relative(rootDir, wxml)}`);
    }
  }

  // 5. WXSS compatibility check: forbid non-ASCII class selectors
  for (const wxss of walkFiles(mpDir, ['.wxss'])) {
    const clean = fs.readFileSync(wxss, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const m = clean.match(/\.[^{\s,:;]*[^\x00-\x7F][^{\s,:;]*/);
    if (m) {
      throw new Error(`WXSS compatibility block: non-ASCII class "${m[0]}" in ${path.relative(rootDir, wxss)}`);
    }
  }

  // 6. JS ES2018 compatibility check: forbid ?? and ?. (known miniprogram-ci traps)
  for (const js of walkFiles(mpDir, ['.js'])) {
    const clean = fs
      .readFileSync(js, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '')
      .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, '""');
    if (/\?\?|\?\.\w/.test(clean)) {
      throw new Error(`ES2018 compatibility block: found ?? or ?. in ${path.relative(rootDir, js)}`);
    }
  }

  // 7. Git credential leak check
  try {
    const tracked = execFileSync('git', ['ls-files'], { cwd: rootDir, encoding: 'utf8' });
    const leaked = tracked
      .split(/\r?\n/)
      .filter((f) => /(^|\/)(private\..*\.key|.*\.key|.*\.pem|\.env)$/.test(f));
    if (leaked.length > 0) {
      throw new Error(`Security block: private credential tracked by git: ${leaked.join(', ')}`);
    }
  } catch (err) {
    if (err && String(err.message).startsWith('Security block:')) throw err;
  }

  console.log('Preflight checks passed (sync + tests + WXML/WXSS/ES2018 + security).');
  if (mode === 'check') return null;

  const appid = process.env.WECHAT_APPID || projectConfig.appid;
  if (!appid || appid === 'touristappid' || appid === 'wx0000000000000000') {
    throw new Error(
      'Missing real WeChat AppID. Copy .env.example to .env and set WECHAT_APPID + WECHAT_PRIVATE_KEY_PATH.'
    );
  }
  const keyRaw = process.env.WECHAT_PRIVATE_KEY_PATH || `private.${appid}.key`;
  const privateKeyPath = path.isAbsolute(keyRaw) ? keyRaw : path.join(rootDir, keyRaw);
  if (!fs.existsSync(privateKeyPath)) {
    throw new Error(
      `Missing WeChat upload private key at: ${privateKeyPath}\n` +
        'Download it from mp.weixin.qq.com -> 开发管理 -> 开发设置 -> 小程序代码上传, and add your IP to the whitelist.'
    );
  }
  return { appid, privateKeyPath };
}

async function main() {
  loadEnvFile();
  const mode = process.argv[2] || 'check';
  if (!['check', 'preview', 'upload'].includes(mode)) {
    console.error('Usage: node scripts/mp-ci.mjs <check|preview|upload>');
    process.exit(1);
  }

  const creds = runPreflight(mode);
  if (!creds) return;

  let ci;
  try {
    const mod = await import('miniprogram-ci');
    ci = mod.default || mod;
  } catch {
    console.error('`miniprogram-ci` is not installed yet. Run: npm install');
    process.exit(1);
  }

  const version = process.env.MP_VERSION || '1.0.0';
  const desc = process.env.MP_DESC || `WiFidoctor 家庭网络体检 ${version} (${mode})`;
  const robot = Number(process.env.MP_ROBOT || 1);

  const project = new ci.Project({
    appid: creds.appid,
    type: 'miniProgram',
    projectPath: path.join(rootDir, 'miniprogram'),
    privateKeyPath: creds.privateKeyPath,
    ignores: ['node_modules/**/*'],
  });

  const setting = {
    es6: true,
    es7: true,
    minifyJS: true,
    minifyWXML: true,
    minifyWXSS: true,
    autoPrefixWXSS: true,
  };

  if (mode === 'preview') {
    const qrcodePath = path.join(rootDir, '.mp-preview-qrcode.jpg');
    const res = await ci.preview({
      project,
      desc,
      robot,
      setting,
      qrcodeFormat: 'image',
      qrcodeOutputDest: qrcodePath,
      onProgressUpdate: console.log,
    });
    console.log('Preview QR generated:', qrcodePath);
    console.log(res);
  } else if (mode === 'upload') {
    const res = await ci.upload({
      project,
      version,
      desc,
      robot,
      setting,
      onProgressUpdate: console.log,
    });
    console.log(`Uploaded version ${version} to WeChat MP backend.`);
    console.log(res);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

import { defineConfig, type Plugin } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { transformSync } from "esbuild";

function minifySpeedtestHtml(): Plugin {
  return {
    name: "minify-speedtest-html",
    enforce: "pre",
    transform(code, id) {
      if (!id.replace(/\\/g, "/").endsWith("/src/ui.ts")) return null;
      let rawHtml: string;
      try {
        rawHtml = new Function(
          code.replace("export const SPEEDTEST_HTML =", "const SPEEDTEST_HTML =") + "; return SPEEDTEST_HTML;",
        )() as string;
      } catch {
        return null;
      }
      if (typeof rawHtml !== "string" || !rawHtml.includes("<!doctype html>")) return null;

      const stash: string[] = [];
      const hold = (s: string) => `\x00HOLD_${stash.push(s) - 1}\x00`;

      let html = rawHtml.replace(/<style>([\s\S]*?)<\/style>/gi, (_, css: string) => {
        const out = transformSync(css, { loader: "css", minify: true, charset: "utf8" }).code.trim();
        return hold(`<style>${out}</style>`);
      });

      html = html.replace(/<script>([\s\S]*?)<\/script>/gi, (_, js: string) => {
        const out = transformSync(js, {
          loader: "js",
          minifyWhitespace: true,
          minifySyntax: true,
          minifyIdentifiers: false,
          charset: "utf8",
        }).code.trim();
        return hold(`<script>${out}</script>`);
      });

      html = html.replace(/<(pre|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, (m: string) => hold(m));
      html = html.replace(/<!--[\s\S]*?-->/g, "");
      html = html.replace(/^[ \t]+/gm, "").replace(/\n+/g, "\n").replace(/>\n+</g, "><");
      html = html.replace(/\x00HOLD_(\d+)\x00/g, (_, idx: string) => stash[Number(idx)]);

      return {
        code: `export const SPEEDTEST_HTML = ${JSON.stringify(html)};\n`,
        map: null,
      };
    },
  };
}

export default defineConfig({
  plugins: [minifySpeedtestHtml(), cloudflare()],
});

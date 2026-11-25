// 只换 index.html 里的教具代码（最后一个 <script>）和样式（<style>），协议运行体（第一个 <script>）逐字节不动。
// 为什么有它：运行体约 200 行，让模型「原样内联」它会整段重打（prod 实测一次 ~1.8 万 output token、约 5 分钟），
// 而它从不需要改。教具代码写进一个单独的文件，用这个脚本换进去；改一处再跑一次即可，可重复。
//   node assemble.mjs <教具包目录> [--tool <教具代码.js>] [--style <样式.css>] [--title <页面标题>]
// 教具代码文件只写 JS 本身（不带 <script> 标签）；样式文件只写 CSS（不带 <style> 标签）。
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const pack = args[0];
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const toolFile = opt("--tool");
const styleFile = opt("--style");
const title = opt("--title");
const fail = (msg) => {
  console.error(`assemble：${msg}`);
  process.exit(1);
};
if (!pack || pack.startsWith("--") || (!toolFile && !styleFile && !title)) {
  fail(
    "用法 node assemble.mjs <教具包目录> [--tool <教具代码.js>] [--style <样式.css>] [--title <页面标题>]",
  );
}

const at = join(pack, "index.html");
if (!existsSync(at)) fail(`教具包目录里没有 index.html：${at}`);
let html = readFileSync(at, "utf8");

if (toolFile) {
  if (!existsSync(toolFile))
    fail(`找不到教具代码文件 ${toolFile}（先把教具代码写进这个文件，再跑；不需要的参数就别传）`);
  const js = readFileSync(toolFile, "utf8");
  if (/<\/script/i.test(js)) fail("教具代码里不能出现 </script>");
  const blocks = [...html.matchAll(/<script>[\s\S]*?<\/script>/g)];
  if (blocks.length !== 2) {
    fail(`index.html 里应恰有两个 <script>（运行体、教具代码），现在是 ${blocks.length} 个`);
  }
  const last = blocks[1];
  html = `${html.slice(0, last.index)}<script>\n${js.replace(/\n*$/, "\n")}</script>${html.slice((last.index ?? 0) + last[0].length)}`;
}

if (styleFile) {
  if (!existsSync(styleFile)) fail(`找不到样式文件 ${styleFile}（还没写样式就不要传 --style）`);
  const css = readFileSync(styleFile, "utf8");
  if (/<\/style/i.test(css)) fail("样式里不能出现 </style>");
  const blocks = [...html.matchAll(/<style>[\s\S]*?<\/style>/g)];
  if (blocks.length !== 1) fail(`index.html 里应恰有一个 <style>，现在是 ${blocks.length} 个`);
  const only = blocks[0];
  html = `${html.slice(0, only.index)}<style>\n${css.replace(/\n*$/, "\n")}</style>${html.slice((only.index ?? 0) + only[0].length)}`;
}

if (title) {
  if (/[<>]/.test(title)) fail("标题里不能有 < >");
  if (!/<title>[^<]*<\/title>/.test(html)) fail("index.html 里没有 <title>");
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`);
}

writeFileSync(at, html);
console.log(`写好 ${at}（${html.length} 字符；运行体未动）`);

// 把运行时、教具代码、样式与默认配置拼成样例教具包的 index.html（单文件、能双击打开）。
//   node examples/teaching-tool/band/dev/sample-src/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/**
 * 拼出样例教具包的 index.html（不写盘）；packages/acceptance 用它核对仓里那份没漂。
 * `dev` 是 `examples/teaching-tool/band/dev` 的绝对路径，`parse` 是 yaml 的解析函数（示例目录旁边没有 node_modules，由调用方给）。
 */
export function buildSampleHtml(dev, parse) {
  const at = (p) => join(dev, "sample-src", p);
  const pack = (p) => join(dev, "sample-pack", p);
  const manifest = JSON.parse(readFileSync(pack("manifest.json"), "utf8"));
  const def = manifest.examples.find((e) => e.id === manifest.defaultExample);
  const config = readFileSync(pack(def.config), "utf8").trim();
  const actions = parse(readFileSync(pack("actions.yaml"), "utf8")).instructions.map((i) => ({
    name: i.name,
    params: i.params ?? [],
  }));
  const tool = readFileSync(at("tool.js"), "utf8")
    .replace("__DEFAULT_CONFIG__", config)
    .replace("__ACTIONS__", JSON.stringify(actions));
  const runtime = readFileSync(
    at("../../agent/skills/teaching-tool-pack/template/tool-runtime.js"),
    "utf8",
  );
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${manifest.name}</title>
<style>
${readFileSync(at("style.css"), "utf8")}</style>
</head>
<body>
<main id="tool-root"></main>
<script>
${runtime}</script>
<script>
${tool}</script>
</body>
</html>
`;
  return html;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dev = fileURLToPath(new URL("..", import.meta.url));
  // yaml 借 packages/cli 的依赖
  const { parse } = createRequire(join(dev, "../../../../packages/cli/package.json"))("yaml");
  const html = buildSampleHtml(dev, parse);
  writeFileSync(join(dev, "sample-pack/index.html"), html);
  console.log(`写好 sample-pack/index.html（${html.length} 字节）`);
}

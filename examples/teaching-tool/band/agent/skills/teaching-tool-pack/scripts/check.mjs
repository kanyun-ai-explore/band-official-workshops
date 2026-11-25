#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
// 教具包自检：把教具包契约的验收判据逐条跑一遍。
//   node check.mjs <教具包目录> [--shots <截图目录>]
// 退出码 0 = 全部通过；1 = 有不通过（逐条打出来）；2 = 环境不对（缺 Chromium 或依赖）。
// 依赖 yaml、ajv、playwright-core（band-tool 环境全局装好，用 NODE_PATH 找）；浏览器用系统 Chromium，不下载。
import { createRequire } from "node:module";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { listenOnBrowserPort } from "./browser-port.mjs";
import {
  ACTION_LIMIT_MS,
  configSchemaIssues,
  contrastFloor,
  textContrast,
  validateActionsRules,
  validateManifestRules,
} from "./rules.mjs";

/** 截图比对时每个通道容许差几个色阶（渲染噪声，见 session 里的 same）。 */
const SHOT_NOISE = 2;

const here = fileURLToPath(new URL(".", import.meta.url));
const args = process.argv.slice(2);
const dir = args[0] && !args[0].startsWith("--") ? resolve(args[0]) : null;
const shotsAt = args.indexOf("--shots");
const shots = shotsAt >= 0 ? resolve(args[shotsAt + 1] ?? "shots") : null;
if (!dir) {
  console.error("用法：node check.mjs <教具包目录> [--shots <截图目录>]");
  process.exit(2);
}

// 依赖：先按常规解析，找不到再到全局 npm 目录找
function load(name) {
  const tries = [
    import.meta.url,
    ...(process.env.NODE_PATH ?? "")
      .split(":")
      .filter(Boolean)
      .map((d) => `file://${resolve(d)}/`),
  ];
  try {
    tries.push(`file://${execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim()}/`);
  } catch {}
  for (const base of tries) {
    try {
      return createRequire(base)(name);
    } catch {}
  }
  console.error(
    `缺依赖 ${name}：band-tool 环境里应已全局装好；不要自己 npm install，回执里写清缺什么`,
  );
  process.exit(2);
}
const YAML = load("yaml");
const Ajv2020 = load("ajv/dist/2020").default ?? load("ajv/dist/2020");
const { chromium } = load("playwright-core");

const failures = [];
const notes = [];
const fail = (what) => failures.push(what);

// ── 1. 静态：manifest、actions.yaml、config schema、示例 ─────────────────
const readJson = (p, what) => {
  try {
    return JSON.parse(readFileSync(join(dir, p), "utf8"));
  } catch (e) {
    fail(`${what}（${p}）读不出来或不是 JSON：${e.message}`);
    return undefined;
  }
};
const ajv = new Ajv2020({ allErrors: true, strict: false });
const schemaOf = (name) => JSON.parse(readFileSync(join(here, "../schemas", name), "utf8"));
const validateWith = (name, value, what) => {
  const v = ajv.compile(schemaOf(name));
  if (!v(value))
    for (const e of v.errors ?? []) fail(`${what}${e.instancePath || "/"} ${e.message}`);
};

const manifest = readJson("manifest.json", "manifest");
let actions;
let configSchema;
const examples = [];
if (manifest) {
  validateWith("manifest.schema.json", manifest, "manifest.json");
  for (const m of validateManifestRules(manifest)) fail(`manifest.json：${m}`);
  for (const k of ["entry", "configSchema", "actions", "manual"])
    if (typeof manifest[k] === "string" && !existsSync(join(dir, manifest[k])))
      fail(`manifest.${k} 指向的 ${manifest[k]} 不存在`);
  // 包根只放契约列的东西
  const allowed = new Set([
    "manifest.json",
    manifest.entry,
    manifest.configSchema,
    manifest.actions,
    manifest.manual,
    "examples",
    "assets",
  ]);
  for (const f of readdirSync(dir))
    if (!allowed.has(f))
      fail(
        `包根多了 ${f}（契约第 1 节只许 manifest、运行体、schema、示例、actions、手册、assets）`,
      );
  try {
    actions = YAML.parse(readFileSync(join(dir, manifest.actions), "utf8"));
  } catch (e) {
    fail(`actions.yaml 解析失败：${e.message}`);
  }
  if (actions) {
    validateWith("actions.schema.json", actions, "actions.yaml");
    for (const m of validateActionsRules(actions)) fail(`actions.yaml：${m}`);
  }
  configSchema = readJson(manifest.configSchema, "config.schema.json");
  if (configSchema) {
    for (const m of configSchemaIssues(configSchema)) fail(`config.schema.json${m}`);
    if (configSchema.type !== "object" || configSchema.additionalProperties !== false)
      fail("config.schema.json 顶层要是 type: object 且 additionalProperties: false");
    let validate;
    try {
      validate = ajv.compile(configSchema);
    } catch (e) {
      fail(`config.schema.json 编译失败：${e.message}`);
    }
    for (const ex of manifest.examples ?? []) {
      const cfg = readJson(ex.config, `示例 ${ex.id}`);
      if (cfg === undefined) continue;
      if (validate && !validate(cfg))
        for (const e of validate.errors ?? [])
          fail(`示例 ${ex.id}${e.instancePath || "/"} ${e.message}`);
      examples.push({ id: ex.id, config: cfg });
    }
  }
  const exDirs = existsSync(join(dir, "examples")) ? readdirSync(join(dir, "examples")) : [];
  for (const d of exDirs) {
    if (!(manifest.examples ?? []).some((e) => e.id === d))
      fail(`examples/${d} 没登记在 manifest.examples 里`);
    const inner = statSync(join(dir, "examples", d)).isDirectory()
      ? readdirSync(join(dir, "examples", d))
      : [d];
    for (const f of inner)
      if (f !== "config.json") fail(`examples/${d}/ 只放 config.json，多了 ${f}`);
  }
}

if (failures.length > 0 || !manifest || !actions) finish();

// ── 2. 浏览器：sandbox iframe 里跑每个示例和每条指令 ──────────────────────
const browserPath =
  process.env.CHROMIUM_PATH ||
  ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable"]
    .map((b) => {
      try {
        return execFileSync("sh", ["-c", `command -v ${b}`], { encoding: "utf8" }).trim();
      } catch {
        return "";
      }
    })
    .find(Boolean);
if (!browserPath) {
  console.error("找不到 Chromium：沙箱环境应是 band-tool；不要自己下载浏览器，回执里写清");
  process.exit(2);
}

const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};
const HARNESS = `<!doctype html><meta charset="utf-8"><body style="margin:0">
<iframe id="t" sandbox="allow-scripts" src="/${manifest.entry}" style="border:0;width:${manifest.display.width}px;height:${manifest.display.height}px"></iframe>
<script>
window.__msgs = [];
window.__probe = [];
window.addEventListener("message", (e) => { if (e.source !== document.getElementById("t").contentWindow) return; (e.data && e.data.ns === "band-tool-probe" ? window.__probe : window.__msgs).push(e.data); });
window.__collect = (seq, type, extra) => document.getElementById("t").contentWindow.postMessage(Object.assign({ ns: "band-tool-probe", type: type || "collect", seq }, extra), "*");
window.__send = (m) => document.getElementById("t").contentWindow.postMessage(Object.assign({ ns: "band-tool", v: 1 }, m), "*");
window.__loaded = new Promise((r) => document.getElementById("t").addEventListener("load", r));
</script>`;
const missing = new Set();
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path === "/__harness__.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end(HARNESS);
  }
  const file = resolve(dir, `.${path}`);
  // 浏览器没见到 <link rel="icon"> 会自己要 /favicon.ico，不是教具引用的文件，包里没有就回 204
  if (path === "/favicon.ico" && !existsSync(file)) {
    res.writeHead(204);
    return res.end();
  }
  if (!file.startsWith(dir + sep) || !existsSync(file) || statSync(file).isDirectory()) {
    missing.add(path);
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  if (path === `/${manifest.entry}`) return res.end(injectProbe(readFileSync(file, "utf8")));
  res.end(readFileSync(file));
});

// 探针（判法与消息见 probe.js 的头注释）：原样读进来包成 <script>，插在 <head> 开头（照查看器的做法，契约 3.1）。
const PROBE = `<script>${readFileSync(new URL("./probe.js", import.meta.url), "utf8")}</script>`;
function injectProbe(html) {
  const head = /<head[^>]*>/i.exec(html);
  return head
    ? html.slice(0, head.index + head[0].length) + PROBE + html.slice(head.index + head[0].length)
    : PROBE + html;
}
const entryHtml = readFileSync(join(dir, manifest.entry), "utf8");
if (/<meta[^>]+http-equiv\s*=\s*["']?content-security-policy/i.test(entryHtml))
  fail(`${manifest.entry} 设了 CSP <meta>，查看器注入的脚本会被挡（契约 3.1）`);
if (/document\.(open|write)\s*\(/.test(entryHtml))
  fail(`${manifest.entry} 用了 document.open / document.write（契约 3.1）`);
await listenOnBrowserPort(server);
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: browserPath, args: ["--no-sandbox"] });
const vars = new Set((actions.state?.variables ?? []).map((v) => v.name));
const specs = actions.instructions ?? [];

function argsFor(spec) {
  const out = {};
  for (const p of spec.params ?? []) {
    if (p.default !== undefined) out[p.name] = p.default;
    else if (p.type === "enum") out[p.name] = p.enum[0];
    else if (p.type === "number" || p.type === "integer")
      out[p.name] = p.minimum ?? Math.min(0, p.maximum ?? 0);
    else if (p.type === "boolean") out[p.name] = false;
    else if (p.type === "string") out[p.name] = "";
    else if (p.type === "json") out[p.name] = {};
  }
  return out;
}

async function session(label) {
  const page = await browser.newPage({
    viewport: { width: manifest.display.width, height: manifest.display.height },
  });
  const problems = [];
  page.on("console", (m) => m.type() === "error" && problems.push(`控制台报错：${m.text()}`));
  page.on("pageerror", (e) => problems.push(`未捕获异常：${e.message}`));
  page.on("request", (r) => {
    const u = r.url();
    if (
      !u.startsWith(origin) &&
      !u.startsWith("data:") &&
      !u.startsWith("blob:") &&
      u !== "about:srcdoc"
    )
      problems.push(`网络请求：${u}`);
  });
  await page.goto(`${origin}/__harness__.html`);
  await page.evaluate(() => window.__loaded);
  let seen = 0;
  const next = async (pred, ms, what) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const msgs = await page.evaluate(() => window.__msgs);
      for (; seen < msgs.length; seen++) {
        const m = msgs[seen];
        check(m, label, problems);
        if (pred(m)) {
          seen++;
          return m;
        }
      }
      await page.waitForTimeout(50);
    }
    problems.push(`${what}：${ms / 1000} 秒内没等到`);
    return null;
  };
  let seq = 0;
  // 同一个问题在一个示例里只报一次，记第一次出现的时机（探针不回话、画面检查、「动画没播完」共用）。
  const reported = new Set();
  const say = (key, when, msg) => {
    if (reported.has(key)) return;
    reported.add(key);
    problems.push(`${when}：${msg}`);
  };
  // 等探针回一条 seq 相同（给了 type 还要类型相同）的消息。探针每类消息都当场回（settle 先回 settling），
  // 所以 2 秒等不到就是它整个哑了：报一次，这个示例里之后不再等它（不然每个状态、每次 settle 都白等到上限）。
  // 只有等 settled 是在等动画（slow），等不到不算哑。
  let silent = false;
  const reply = async (n, when, { type, slow = false } = {}) => {
    if (silent) return null;
    for (const end = Date.now() + (slow ? ACTION_LIMIT_MS + 1000 : 2000); Date.now() < end; ) {
      const got = await page.evaluate(
        ([x, t]) => window.__probe.find((p) => p.seq === x && (!t || p.type === t)),
        [n, type],
      );
      if (got) return got;
      await page.waitForTimeout(50);
    }
    if (!slow) {
      silent = true;
      say(
        "silent",
        when,
        "注入的探针脚本没回话（被 CSP 挡了、message 被拦，或页面被整个重写；契约 3.1）",
      );
    }
    return null;
  };
  const probe = async (when) => {
    const n = ++seq;
    await page.evaluate((x) => window.__collect(x), n);
    const got = await reply(n, when);
    if (!got) return;
    if (got.ids.length === 0)
      problems.push(`${when}：页面里没有带 data-tool-id 的元素（意见挂不上画面元素，契约 3.4）`);
    const d = got.ids.filter((x, i) => got.ids.indexOf(x) !== i);
    if (d.length) problems.push(`${when}：data-tool-id 重复 ${[...new Set(d)].join(", ")}`);
  };
  // 等画面稳定再截图：先等探针回 settled（字体、有限动画、两帧；有限动画最多等 ACTION_LIMIT_MS，到点还在播就报），
  // 再连拍到相邻两张一样（最多 3 秒），返回最后一张。
  // 只为截图、画面检查时传 stable=false，不连拍：有无限循环动画的画面永远拍不到两张一样，每个状态白等 3 秒。
  // 探针当场回 settling 才等 settled；探针哑了（2 秒没有 settling）只报一次，不再等到上限。
  const settled = async (stable = true, when = "等画面稳定时") => {
    const n = ++seq;
    await page.evaluate(([x, cap]) => window.__collect(x, "settle", { cap }), [n, ACTION_LIMIT_MS]);
    if (await reply(n, when, { type: "settling" })) {
      const got = await reply(n, when, { type: "settled", slow: true });
      if (got && got.running > 0)
        say(
          "running",
          when,
          `画面 ${ACTION_LIMIT_MS / 1000} 秒内没停下来：还有 ${got.running} 个动画在播（单条指令连动画要在 ${ACTION_LIMIT_MS / 1000} 秒内播完；一直循环的装饰动画用 infinite）`,
        );
    }
    let shot = await page.screenshot();
    if (!stable) return shot;
    for (const stop = Date.now() + 3000; Date.now() < stop; ) {
      await page.waitForTimeout(100);
      const again = await page.screenshot();
      if (await same(again, shot)) return again;
      shot = again;
    }
    return shot;
  };
  // 两张截图算不算同一画面：逐字节一样直接算；不一样再在测试页里解码、逐像素比，每个通道差不超过 SHOT_NOISE 个色阶的不算差别。
  // 依据：带无限循环动画的元素停在第 0 帧后，前后两次截图偶尔只在这个元素的文字框里差 166 个像素、每通道最多差 1
  // （抗锯齿 / 合成的噪声，CI 上间歇报「默认配置不一致」）。真不一致（文字、位置、配色）差的远不止这些。
  const same = async (a, b) => {
    if (a.equals(b)) return true;
    return page.evaluate(
      async ([x, y, noise]) => {
        const pixels = async (b64) => {
          const img = await createImageBitmap(
            await (await fetch(`data:image/png;base64,${b64}`)).blob(),
          );
          const g = new OffscreenCanvas(img.width, img.height).getContext("2d");
          g.drawImage(img, 0, 0);
          return g.getImageData(0, 0, img.width, img.height).data;
        };
        const [p, q] = await Promise.all([pixels(x), pixels(y)]);
        if (p.length !== q.length) return false;
        for (let i = 0; i < p.length; i++) if (Math.abs(p[i] - q[i]) > noise) return false;
        return true;
      },
      [a.toString("base64"), b.toString("base64"), SHOT_NOISE],
    );
  };
  // 画面检查：在画面稳定后调。
  const layout = async (when) => {
    const n = ++seq;
    await page.evaluate((x) => window.__collect(x, "layout"), n);
    const got = await reply(n, when);
    if (!got) return;
    const outs = got.items.filter((it) => it.out);
    if (outs.length)
      say(
        "out",
        when,
        `画面检查：${outs
          .slice(0, 4)
          .map((it) => `「${it.text || it.id}」[${it.box.join(", ")}]`)
          .join(
            "、",
          )}${outs.length > 4 ? ` 等 ${outs.length} 个` : ""} 超出画面 ${got.w}×${got.h}（投屏时被裁掉或压住别的东西；按 manifest.display 的尺寸排版）`,
      );
    for (const it of got.items) {
      if (it.coveredBy)
        say(
          `cover ${it.id} ${it.text}`,
          when,
          `画面检查：文字「${it.text}」（${it.id}）被「${it.coveredBy}」盖住了`,
        );
      if (it.fg) {
        const r = textContrast(it);
        const floor = contrastFloor(it);
        if (r !== null && r < floor)
          say(
            `contrast ${it.id} ${it.text}`,
            when,
            `画面检查：文字「${it.text}」（${it.id}）对比度 ${r.toFixed(2)}:1，低于 ${floor}:1（字色 ${it.fg}，${it.size}px；淡入的文字等动画播完再量，这里已经等过了）`,
          );
      }
    }
  };
  return {
    page,
    problems,
    next,
    probe,
    settled,
    same,
    layout,
    send: (m) => page.evaluate((x) => window.__send(x), m),
  };
}

function check(m, label, problems) {
  if (!m || m.ns !== "band-tool" || m.v !== 1)
    return problems.push(`${label}：收到不带 ns/v 的消息 ${JSON.stringify(m).slice(0, 120)}`);
  const v = ajv.compile(schemaOf("message.schema.json"));
  if (!v(m))
    problems.push(
      `${label}：消息不合协议 ${JSON.stringify(m).slice(0, 160)}（${v.errors?.[0]?.instancePath} ${v.errors?.[0]?.message}）`,
    );
  if (m.type === "error") problems.push(`${label}：教具报错 ${m.code} ${m.message}`);
  if (m.state) {
    const keys = Object.keys(m.state).sort().join(",");
    if (keys !== [...vars].sort().join(","))
      problems.push(`${label}：state 的键 [${keys}] 和 actions.yaml 的变量对不上`);
  }
  if (m.available)
    for (const a of m.available)
      if (!specs.some((s) => s.name === a))
        problems.push(`${label}：available 里的 ${a} 不是声明过的指令`);
}

// 2a. 不发 init：1 秒后自己用默认配置启动，初始状态与默认示例 init 后相同
{
  const s = await session("自启动");
  const self = await s.next((m) => m.type === "ready", 4000, "自启动的 ready");
  if (self && self.exampleId !== manifest.defaultExample)
    s.problems.push(`自启动的 ready.exampleId 应是 ${manifest.defaultExample}`);
  const def = examples.find((e) => e.id === manifest.defaultExample);
  if (self && def) {
    const before = await s.settled();
    await s.send({ type: "init", config: def.config, exampleId: def.id });
    const again = await s.next((m) => m.type === "ready", 5000, "默认示例 init 后的 ready");
    const after = await s.settled();
    // 状态与画面都要一样：内联的默认配置就是默认示例的配置
    if (
      again &&
      (JSON.stringify(again.state) !== JSON.stringify(self.state) || !(await s.same(before, after)))
    )
      s.problems.push(
        "内联的默认配置和 examples 里的默认示例不一致（自启动与发默认示例 init 后的状态或画面不同）",
      );
  }
  // 未知指令
  await s.send({ type: "action", id: "probe-unknown", name: "__no_such_action__", args: {} });
  const r = await s.next(
    (m) => m.type === "actionResult" && m.id === "probe-unknown",
    5000,
    "未知指令的 actionResult",
  );
  if (r && r.error?.code !== "UNKNOWN_ACTION")
    s.problems.push(`未知指令应回 UNKNOWN_ACTION，实际 ${JSON.stringify(r.error)}`);
  failures.push(...s.problems.map((p) => `自启动：${p}`));
  await s.page.close();
}

// 2b. 每个示例（examples/<场景> 逐个，不只默认示例）：init → ready；按 available 走完每条指令；
// 每到一个状态，把不可用的指令都试一遍
const executed = new Map(specs.map((s) => [s.name, new Set()]));
// 每个示例实际走的顺序：「走不到」时原样打出来，不用读源码猜遍历规则
const walks = [];
// 每条指令在所有示例里实际回过的错误码：声明了却一次都没回过的，判不通过（声明了不抛，交付门就是空的）
const seenCodes = new Map(specs.map((s) => [s.name, new Set()]));
for (const ex of examples) {
  const s = await session(`示例 ${ex.id}`);
  await s.send({ type: "init", config: ex.config, exampleId: ex.id });
  let cur = await s.next((m) => m.type === "ready", 5000, "init 后的 ready");
  if (cur) {
    await s.probe("ready 后");
    const shot = await s.settled(false, "ready 后");
    await s.layout("ready 后");
    if (shots) {
      mkdirSync(shots, { recursive: true });
      writeFileSync(join(shots, `${ex.id}-0-ready.png`), shot);
    }
    const done = new Set();
    const walk = [];
    walks.push({ id: ex.id, walk });
    // 探过的「指令 × 状态」：同一条指令在不同状态下不可用，原因可能不同，各探一次
    const probedAt = new Set();
    let n = 0;
    let b = 0;
    // 不可用的指令：回它自己声明过的错误码，状态不变。每到一个状态，把此刻不可用、在这个状态下没探过的都探一遍
    const probeBlocked = async () => {
      const at = JSON.stringify(cur.state);
      for (const blocked of specs) {
        if ((cur.available ?? []).includes(blocked.name) || (blocked.errors ?? []).length === 0)
          continue;
        const key = `${blocked.name}\u0000${at}`;
        if (probedAt.has(key)) continue;
        probedAt.add(key);
        const id = `b${++b}`;
        await s.send({ type: "action", id, name: blocked.name, args: argsFor(blocked) });
        const r = await s.next(
          (m) => m.type === "actionResult" && m.id === id,
          ACTION_LIMIT_MS,
          `不可用指令 ${blocked.name} 的 actionResult`,
        );
        if (!r) return;
        if (!r.ok && r.error?.code) seenCodes.get(blocked.name)?.add(r.error.code);
        const declared = (blocked.errors ?? []).map((e) => e.code);
        if (r.ok || !declared.includes(r.error?.code)) {
          s.problems.push(
            `不可用的 ${blocked.name} 应回它声明的错误码之一 [${declared.join(", ")}]，实际 ${r.ok ? "ok" : r.error?.code}`,
          );
          // 它真的执行了：后面按它回的状态接着走，免得错判成「状态没变」
          cur = r;
          return;
        }
        if (JSON.stringify(r.state) !== at) {
          s.problems.push(`不可用的 ${blocked.name} 失败了却改了状态`);
          cur = r;
          return;
        }
      }
    };
    await probeBlocked();
    for (let guard = 0; guard < specs.length * 3; guard++) {
      const pick = (cur.available ?? []).find(
        (a) => !done.has(a) && specs.some((x) => x.name === a),
      );
      if (!pick) break;
      const spec = specs.find((x) => x.name === pick);
      done.add(pick);
      const id = `a${++n}`;
      await s.send({ type: "action", id, name: pick, args: argsFor(spec) });
      const r = await s.next(
        (m) => m.type === "actionResult" && m.id === id,
        ACTION_LIMIT_MS,
        `指令 ${pick} 的 actionResult`,
      );
      if (!r) break;
      executed.get(pick).add(ex.id);
      walk.push(pick);
      if (!r.ok) {
        if (r.error?.code) seenCodes.get(pick)?.add(r.error.code);
        const declared = (spec.errors ?? []).map((e) => e.code);
        if (!declared.includes(r.error?.code))
          s.problems.push(
            `指令 ${pick} 在 available 里却失败：${r.error?.code} ${r.error?.message}`,
          );
      }
      cur = r;
      await s.probe(`指令 ${pick} 后`);
      const shot = await s.settled(false, `指令 ${pick} 后`);
      await s.layout(`指令 ${pick} 后`);
      if (shots) writeFileSync(join(shots, `${ex.id}-${n}-${pick}.png`), shot);
      await probeBlocked();
    }
  }
  await s.page.waitForTimeout(200);
  failures.push(...s.problems.map((p) => `示例 ${ex.id}：${p}`));
  await s.page.close();
}
const walkText = walks
  .map((w) => `${w.id}：ready${w.walk.map((n) => ` → ${n}`).join("")}`)
  .join("；");
for (const [name, where] of executed)
  if (where.size === 0)
    fail(
      `指令 ${name} 在任何示例里都没执行到（从 available 走不到它）。自检每个示例只走一遍，每步执行 available 里排在最前、还没执行过的那条（顺序 = 教具代码 actions 数组的顺序）；这次走的是 ${walkText}。把 ${name} 排到会让它不可用的指令前面，或改 available 让它在走到的某个状态下为 true`,
    );
for (const x of specs)
  for (const e of x.errors ?? [])
    if (!seenCodes.get(x.name)?.has(e.code))
      fail(
        `指令 ${x.name} 声明了错误码 ${e.code}（${e.condition ?? ""}），走遍所有示例都没回过：实现里补上这种情况的 tool.fail，或删掉这条声明（自检只在 available 给它 false 的状态下试它，这样的状态要在某个示例的走法里出现）`,
      );
for (const p of missing) fail(`运行体引用了包里没有的文件 ${p}`);

await browser.close();
server.close();
finish();

function finish() {
  for (const n of notes) console.log(`注意：${n}`);
  if (failures.length === 0) {
    console.log(
      `通过：${examples.length} 个示例、${(actions?.instructions ?? []).length} 条指令${shots ? `；截图在 ${relative(process.cwd(), shots)}` : ""}`,
    );
    process.exit(0);
  }
  console.log(`不通过（${failures.length} 条）：`);
  for (const f of [...new Set(failures)]) console.log(`- ${f}`);
  process.exit(1);
}

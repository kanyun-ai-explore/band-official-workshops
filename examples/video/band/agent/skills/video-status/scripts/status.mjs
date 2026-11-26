#!/usr/bin/env node
// 视频工程一次看全：工程能不能复用、帧表、旁白时长与回读、lint、静帧判读、音频质检、后台任务。
// 替掉回合里一次次 sed / head / grep / tail / ps 分段读（prod 读数：video 回合调用 P50 35 / P90 104，
// 最长回合 131 次里读工程状态 24 次、轮询后台任务 23 次）。
//
//   node status.mjs [--from <frames.mjs>|--from none] [--project <目录>] [--no-lint] [--wait <秒>]
//
//   --from <frames.mjs>  开工时用：工程里的 frames.mjs 与它一样就原样复用（不重搭、不重装、旁白与转写缓存都在）；
//                        不一样或工程不在，就用插件的 scaffold.sh 从它恢复（同目录的旁白、候选一起带上）。
//   --from none          还没有任何版本（第一次出分镜）：工程不在才从插件示例搭。
//   不给 --from          只看状态，不动工程。
//   --wait <秒>          有 narrate / audio-quality / prepare-asr / stills 在后台跑时，先等它们结束（最多 60 秒）再打状态；
//                        渲染不在这里等，用 render.mjs --wait --minutes 1。
//   --no-lint            不跑 lint（lint 要起 HyperFrames，几秒）。
//
// 只读插件写出的文件（hf/frames.json、vo/narration.json、hf/boards/check.json、hf/renders/*.json），
// 插件版本变了某个文件不在或换了形状，就打「读不出」接着往下，不中断；退出码恒为 0，除非 scaffold 失败（1）。
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, realpathSync, renameSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] ?? "") : undefined;
};
const project = (() => {
  const p = resolve(opt("--project") ?? join(homedir(), "video"));
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
})();
const from = opt("--from");
const lint = !args.includes("--no-lint");
const waitSec = Math.min(60, Math.max(0, Number(opt("--wait") ?? 0) || 0));

const out = [];
const say = (s = "") => out.push(s);
const readJson = (f) => {
  try {
    return JSON.parse(readFileSync(f, "utf8"));
  } catch {
    return undefined;
  }
};
const sha = (f) => {
  try {
    return createHash("sha256").update(readFileSync(f)).digest("hex");
  } catch {
    return null;
  }
};
const num = (x) => (typeof x === "number" && Number.isFinite(x) ? x.toFixed(2) : "?");
const cut = (s, n) => {
  const t = String(s ?? "").replace(/\s+/g, " ");
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

// ---- 插件的 scaffold.sh：装载在 ~/.claude/skills/ 下名字带 launch-video 的 skill 目录里
function findScaffold() {
  if (process.env.LAUNCH_VIDEO_SKILL_DIR)
    return join(process.env.LAUNCH_VIDEO_SKILL_DIR, "scripts/scaffold.sh");
  const roots = [join(homedir(), ".claude/skills"), "/workspace/.claude/skills"];
  for (const r of roots) {
    let names = [];
    try {
      names = readdirSync(r);
    } catch {
      continue;
    }
    for (const n of names.filter((n) => n.endsWith("launch-video")).sort()) {
      const f = join(r, n, "scripts/scaffold.sh");
      if (existsSync(f)) return f;
    }
  }
  return null;
}

function scaffold(src) {
  const sh = findScaffold();
  if (!sh) {
    console.log(
      "工程：找不到 launch-video skill 的 scripts/scaffold.sh（应在 ~/.claude/skills/*launch-video/ 下）；照 launch-video skill「工程」一节手动建",
    );
    process.exit(1);
  }
  const r = spawnSync("bash", [sh, project, ...(src ? [src] : [])], { encoding: "utf8" });
  if (r.status !== 0) {
    console.log(
      `工程：scaffold.sh 失败（退出 ${r.status}）：${cut(`${r.stderr}${r.stdout}`.trim().split("\n").slice(-3).join(" / "), 400)}`,
    );
    process.exit(1);
  }
}

// ---- 1. 工程：复用还是恢复
let restored = false;
const projFrames = join(project, "frames.mjs");
const haveProject = existsSync(projFrames) && existsSync(join(project, "engine.mjs"));
if (from !== undefined) {
  if (from === "none" || from === "") {
    if (haveProject) say(`工程：复用 ${project}（还没有版本可对照）`);
    else {
      scaffold(null);
      say(`工程：新建 ${project}（从插件示例起）`);
    }
  } else {
    const src = resolve(from);
    if (!existsSync(src)) {
      console.log(
        existsSync(`${src}.bandref`)
          ? `工程：${from} 的字节不在本轮包里（只有 .bandref 占位）：先用协议的取文件命令（run.py … fetch）取回再跑本命令`
          : `工程：--from 给的 ${src} 不存在；按阶段说明找对版本里的 frames.mjs，或第一次出分镜用 --from none`,
      );
      process.exit(1);
    }
    if (haveProject && sha(projFrames) === sha(src)) {
      say(
        `工程：复用 ${project}（frames.mjs 与 ${from} 一致，不用重搭；旁白、转写缓存、静帧都还在）`,
      );
    } else {
      // 版本里的旁白要是只有 .bandref 占位，scaffold.sh 拷不过来，没改的句子会被重合成：先取回
      const srcDir = dirname(src);
      const rel = relative(process.cwd(), srcDir) || ".";
      const refs = readdirSync(srcDir)
        .filter((f) => /^(vo-.*\.wav|narration\.json|storyboard\.json)\.bandref$/.test(f))
        .map((f) => join(rel, f.slice(0, -".bandref".length)));
      if (refs.length) {
        console.log(
          `工程：${rel} 里有 ${refs.length} 份旁白文件只有 .bandref 占位，先用协议的取文件命令（run.py … fetch）一次取回再跑本命令，否则没改的句子会重合成：\n${refs.join(" ")}`,
        );
        process.exit(1);
      }
      if (haveProject) {
        // 带时间戳：多次恢复不互相覆盖备份
        const bak = `${projFrames}.before-restore-${new Date().toISOString().replace(/[:.]/g, "-")}`;
        renameSync(projFrames, bak);
        say(`工程：${project} 里的 frames.mjs 与 ${from} 不同，已挪到 ${bak}，从版本恢复`);
      }
      scaffold(src);
      restored = true;
      say(
        `工程：从 ${from} 恢复到 ${project}（同目录的旁白 wav、转写缓存、候选一起带上，没改的句子不重合成）`,
      );
    }
  }
} else if (!haveProject) {
  say(`工程：${project} 不在。开工先跑一次本命令带 --from（见阶段说明）`);
  console.log(out.join("\n"));
  process.exit(0);
} else say(`工程：${project}`);

// ---- 后台任务（先等，再看状态）
const JOB =
  /\b(narrate|audio-quality|prepare-asr|stills|stills-check|render|build-frames|export-band)\.mjs\b/;
function jobs() {
  // Linux 沙箱：直接读 /proc（不依赖环境里装没装 ps），只算 cwd 在这个工程里的进程
  if (existsSync("/proc/self")) {
    const found = [];
    for (const pid of readdirSync("/proc").filter((d) => /^\d+$/.test(d))) {
      if (Number(pid) === process.pid) continue;
      try {
        const argv = readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").join(" ");
        if (!/\bnode\b/.test(argv) || !JOB.test(argv)) continue;
        const cwd = realpathSync(`/proc/${pid}/cwd`);
        if (cwd !== project && !cwd.startsWith(`${project}/`)) continue;
        const age = Math.round((Date.now() - statSync(`/proc/${pid}`).mtimeMs) / 1000);
        found.push({ pid, etime: `${age} 秒`, what: argv.match(JOB)[0] });
      } catch {}
    }
    return found;
  }
  // 本机调试（没有 /proc）：用 ps，分不出工程，全算
  let ps = "";
  try {
    ps = execFileSync("ps", ["-eo", "pid=,etime=,args="], { encoding: "utf8" });
  } catch {
    return [];
  }
  return ps
    .split("\n")
    .map((l) => l.trim().match(/^(\d+)\s+(\S+)\s+(.*)$/))
    .filter((m) => m && Number(m[1]) !== process.pid && /\bnode\b/.test(m[3]) && JOB.test(m[3]))
    .map((m) => ({ pid: m[1], etime: m[2], what: m[3].match(JOB)[0] }));
}
// --wait 只等文档里说的这几样；渲染有自己的 render.mjs --wait，build / export 是前台短命令
const WAIT = /^(narrate|audio-quality|prepare-asr|stills)\.mjs$/;
let waited = 0;
if (waitSec > 0) {
  const t0 = Date.now();
  const end = t0 + waitSec * 1000;
  while (jobs().some((j) => WAIT.test(j.what)) && Date.now() < end) spawnSync("sleep", ["2"]);
  waited = Math.round((Date.now() - t0) / 1000);
}
const running = jobs();
const stillWaiting = running.some((j) => WAIT.test(j.what));
const renderRunning = running.some((j) => j.what === "render.mjs");
say(
  running.length
    ? `后台：${running.map((j) => `${j.what}（pid ${j.pid}，已跑 ${j.etime}）`).join("；")}${waitSec && stillWaiting ? `；等了 ${waited} 秒还没完，说一句进度再等` : ""}${waitSec && renderRunning ? "；渲染不在这里等，用 render.mjs --wait --minutes 1" : ""}`
    : "后台：没有在跑的 narrate / audio-quality / prepare-asr / stills / render",
);

// 刚恢复：hf/ 里的帧表、质检、静帧判读还是恢复前那个工程的，不打，免得当成这一版的结果
if (restored) {
  say(
    "刚从版本恢复：帧表、旁白回读、静帧判读、lint 要先 node build-frames.mjs 再跑本命令看（hf/ 里留的是恢复前的旧结果，这里不打）",
  );
  console.log(out.join("\n"));
  process.exit(0);
}

// ---- 2. build 新不新
let stale = "读不出";
try {
  const eng = await import(pathToFileURL(join(project, "engine.mjs")).href);
  if (typeof eng.staleBuild === "function")
    stale = existsSync(join(project, "hf/build.json"))
      ? (eng.staleBuild(project) ?? "是最新的")
      : "还没 build（node build-frames.mjs）";
} catch {}
say(`build：${stale}`);

// ---- 3. 帧表（hf/frames.json，build 写）
const frames = readJson(join(project, "hf/frames.json"));
const narration = readJson(join(project, "vo/narration.json"));
if (Array.isArray(frames) && frames.length) {
  const last = frames.at(-1);
  const total = (last?.start ?? 0) + (last?.dur ?? 0);
  say();
  say(`帧表（${frames.length} 帧，共 ${num(total)} 秒）：`);
  say("| # | id | 标题 | 开始 | 时长 | 静帧时刻 | 旁白 |");
  say("| --- | --- | --- | --- | --- | --- | --- |");
  frames.forEach((f, i) => {
    const clips = narration?.frames?.[f.id];
    const vo =
      Array.isArray(clips) && clips.length
        ? `${clips.length} 句 ${num(clips.reduce((a, c) => a + (c.dur ?? 0), 0))} 秒`
        : cut(f.vo, 16) || "—";
    say(
      `| ${i + 1} | ${f.id} | ${cut(f.title ?? "", 14)} | ${num(f.start)} | ${num(f.dur)} | ${num(f.poster)} | ${vo} |`,
    );
  });
} else say("帧表：hf/frames.json 读不出（还没 build）");

// ---- 4. 旁白（vo/narration.json，narrate 写）
say();
if (narration?.frames && typeof narration.frames === "object") {
  const all = Object.entries(narration.frames).flatMap(([id, cs]) =>
    (Array.isArray(cs) ? cs : []).map((c) => ({ id, ...c })),
  );
  const bad = all.filter((c) => c.ok === false);
  const usage = readJson(join(project, "vo/usage.json"));
  say(
    `旁白：${all.length} 句，共 ${num(all.reduce((a, c) => a + (c.dur ?? 0), 0))} 秒；念法 ${narration.take?.mode ?? "?"}；回读对不上 ${bad.length} 句${
      usage
        ? `；本次合成 tts ${usage.ttsCalls ?? "?"} 次 / ${usage.ttsTokens ?? "?"} token，asr ${usage.asrCalls ?? "?"} 次 / ${usage.asrSeconds ?? "?"} 秒`
        : ""
    }`,
  );
  for (const c of bad)
    say(
      `  - ${c.id}：「${cut(c.text, 30)}」听成「${cut(c.heard, 30)}」${c.status ? `（${c.status}）` : ""}`,
    );
} else say("旁白：vo/narration.json 不在（没合成，或这片子不带旁白）");

// ---- 5. 音频质检（audio-quality --source / 导出时写）
const aq = readJson(join(project, "hf/renders/audio-quality.json"));
const eng = readJson(join(project, "hf/renders/english-check.json"));
const align = readJson(join(project, "hf/renders/alignment.json"));
if (aq || eng || align) {
  const part = (name, x) =>
    x ? `${name} ${x.ok ? "过" : x.status === "unverified" ? "未核" : "不过"}` : null;
  say(
    `音频质检：${[part("总", aq), part("英文原词", eng ?? aq?.english), part("动作对词", align ?? aq?.alignment), part("成片回读", aq?.rendered)].filter(Boolean).join("，")}（细节在 hf/renders/*.json）`,
  );
} else say("音频质检：还没跑（hf/renders/ 下没有结果）");

// ---- 6. 静帧判读（stills.mjs --check 写 hf/boards/check.json）
const check = readJson(join(project, "hf/boards/check.json"));
if (check) {
  const issues = Array.isArray(check.issues) ? check.issues : [];
  const when = (() => {
    try {
      return statSync(join(project, "hf/boards/check.json")).mtime.toISOString().slice(11, 19);
    } catch {
      return "?";
    }
  })();
  say(
    `静帧判读（${when} UTC）：${issues.length ? `${issues.length} 个问题` : "没有问题"}${check.round !== undefined ? `；第 ${check.round} 轮` : ""}${
      Array.isArray(check.skipped) && check.skipped.length
        ? `；没判：${check.skipped.join("、")}`
        : ""
    }`,
  );
  for (const i of issues.slice(0, 12))
    say(
      `  - ${i.shot ?? "?"} ${i.kind ?? ""}：${cut(i.detail ?? i.user ?? JSON.stringify(i), 80)}`,
    );
  if (issues.length > 12) say(`  …还有 ${issues.length - 12} 个，见 hf/boards/check.json`);
  if (check.next) say(`  下一步：${check.next}`);
} else say("静帧判读：还没跑（node stills.mjs --check）");

// ---- 7. lint（HyperFrames）
if (lint && existsSync(join(project, "hf/index.html")) && existsSync(join(project, "hfx.sh"))) {
  const r = spawnSync("bash", ["../hfx.sh", "lint"], {
    cwd: join(project, "hf"),
    encoding: "utf8",
    timeout: 120_000,
  });
  const lines = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n").filter(Boolean);
  const sum = lines.filter((l) => /error|warning|✓|✗|problem/i.test(l)).slice(-6);
  say(
    `lint（退出 ${r.status ?? "超时"}）：${(sum.length ? sum : lines.slice(-4)).map((l) => cut(l, 160)).join(" / ") || "无输出"}`,
  );
} else if (lint) say("lint：hf/index.html 不在（还没 build），没跑");

console.log(out.join("\n"));

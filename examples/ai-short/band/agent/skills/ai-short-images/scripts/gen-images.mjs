#!/usr/bin/env node
// 并发出图：同时跑几个 band-media 的 `media.py image`，一张图一个镜头（或角色）。
//   node gen-images.mjs --aspect 9:16 --work <目录> [--jobs 3] <id> [<id> …]
// 提示词读 <目录>/p-<id>.txt，图写 <目录>/<id>.jpg（开跑前先删掉同名旧图，失败的镜头不会留下旧图被误打包）。
// 环境变量：MEDIA_SKILL（band-media skill 目录，必填）、MEDIA_PY（setup.py 返回的 Python，缺省 python3）。
//
// 为什么有这个脚本：逐张串行出图时一张 22–30 s，八个镜头分两批共 207 s。同时跑 3 张，八张约三轮。并发上限缺省 3、最多 4：出图花的是项目成员自己的模型额度，
// 上游限流（429）时不硬冲。
//
// 失败怎么算（照 stages/stills.md「出图连续 2 次 5xx 就停下」，并发下按完成顺序数「连续」）：
// - 按完成顺序连续 2 张 5xx：不再发起新的出图，已在跑的等它结束，没开始的记 SKIP；退出 3。中间有一张成功就清零，
//   所以「503 → 成功 → 502」不停；一旦连续到 2 次就停下，之后才跑完的那几张即使成功也不解除（本回合不再出图）。连续数记在 <目录>/.5xx-count，同一个目录跨多次调用接着数（例如按意见只重出
//   一个镜头、连着两次 503），已到 2 次再调用就一张不发、直接退出 3。
// - 429：等其余镜头跑完后逐张再试一次（并发 1）；还是 429 就记失败。
// - 其余失败（4xx、超时、画幅不对）：记失败，其他镜头照跑；退出 1。
// 每张跑完打一行 OK / FAIL / SKIP，最后一行是 JSON 汇总。
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MAX_JOBS = 4;
const STOP_AFTER_5XX = 2;

export function parseArgs(argv) {
  const opts = { aspect: null, work: null, jobs: 3, ids: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--aspect") opts.aspect = argv[++i];
    else if (a === "--work") opts.work = argv[++i];
    else if (a === "--jobs") opts.jobs = Number(argv[++i]);
    else if (a.startsWith("--")) throw new Error(`不认识的参数 ${a}`);
    else opts.ids.push(a);
  }
  if (opts.aspect !== "9:16" && opts.aspect !== "16:9")
    throw new Error("--aspect 只能是 9:16 或 16:9");
  if (!opts.work) throw new Error("缺 --work <目录>");
  if (!Number.isInteger(opts.jobs) || opts.jobs < 1) throw new Error("--jobs 要是正整数");
  opts.jobs = Math.min(opts.jobs, MAX_JOBS);
  if (!opts.ids.length) throw new Error("至少给一个镜头 id");
  if (new Set(opts.ids).size !== opts.ids.length) throw new Error("镜头 id 有重复");
  for (const id of opts.ids)
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) throw new Error(`镜头 id 不合法：${id}`);
  opts.work = resolve(opts.work);
  return opts;
}

// media.py 的 HTTP 失败写成「媒体 HTTP 请求失败（状态 503）」
export function statusOf(text) {
  const m = /状态\s*(\d{3})/.exec(text);
  return m ? Number(m[1]) : null;
}

function runOne(opts, id, env) {
  const started = Date.now();
  const out = join(opts.work, `${id}.jpg`);
  rmSync(out, { force: true });
  return new Promise((done) => {
    const child = spawn(
      env.MEDIA_PY || "python3",
      [
        join(env.MEDIA_SKILL, "scripts", "media.py"),
        "image",
        "--aspect",
        opts.aspect,
        "--prompt-file",
        join(opts.work, `p-${id}.txt`),
        "--out",
        out,
      ],
      { env, stdio: ["ignore", "pipe", "pipe"] },
    );
    let log = "";
    child.stdout.on("data", (d) => {
      log += d;
    });
    child.stderr.on("data", (d) => {
      log += d;
    });
    child.on("error", (e) => {
      log += String(e.message);
    });
    child.on("close", (code) => {
      const seconds = Math.round((Date.now() - started) / 100) / 10;
      const ok = code === 0 && existsSync(out);
      const last =
        log
          .trim()
          .split("\n")
          .filter((l) => l.trim())
          .at(-1) ?? `退出码 ${code}`;
      // 成功时 last 是 media.py 打出的那行 JSON（实际宽高、字节），原样带进 OK 行
      done({ id, ok, status: ok ? null : statusOf(log), message: last, seconds });
    });
  });
}

export async function generate(opts, env = process.env, log = console.log) {
  if (!env.MEDIA_SKILL) throw new Error("缺环境变量 MEDIA_SKILL（band-media skill 目录）");
  const missing = opts.ids.filter((id) => !existsSync(join(opts.work, `p-${id}.txt`)));
  if (missing.length)
    throw new Error(`缺提示词文件：${missing.map((id) => `p-${id}.txt`).join("、")}`);

  const started = Date.now();
  const results = new Map();
  const countFile = join(opts.work, ".5xx-count");
  let fiveXX = 0;
  try {
    const n = Number(readFileSync(countFile, "utf8").trim());
    if (Number.isInteger(n) && n > 0) fiveXX = n;
  } catch {}
  const stopped = () => fiveXX >= STOP_AFTER_5XX;
  const report = (r, note = "") => {
    if (r.ok) log(`OK ${r.id} ${r.seconds}s ${r.message}${note}`);
    else log(`FAIL ${r.id} ${r.status ?? "-"} ${r.message}${note}`);
  };

  const pool = async (ids, jobs) => {
    const queue = [...ids];
    const worker = async () => {
      while (queue.length && !stopped()) {
        const id = queue.shift();
        const r = await runOne(opts, id, env);
        if (r.ok) {
          // 成功清零：「连续 2 次」在并发下按完成顺序数
          if (fiveXX > 0 && !stopped()) {
            fiveXX = 0;
            writeFileSync(countFile, "0\n");
          }
        } else if (r.status !== null && r.status >= 500) {
          fiveXX++;
          writeFileSync(countFile, `${fiveXX}\n`);
        }
        results.set(id, r);
        report(r);
      }
    };
    await Promise.all(Array.from({ length: Math.min(jobs, ids.length) }, worker));
  };

  await pool(opts.ids, opts.jobs);
  // 429：别的都跑完了再逐张补一次
  const limited = opts.ids.filter((id) => results.get(id)?.status === 429);
  if (limited.length && !stopped()) {
    log(`429 限流 ${limited.length} 张，逐张再试一次`);
    await pool(limited, 1);
  }

  const skipped = opts.ids.filter((id) => !results.has(id));
  for (const id of skipped) log(`SKIP ${id}（已连续 ${fiveXX} 次 5xx，没发起）`);
  const ok = opts.ids.filter((id) => results.get(id)?.ok);
  const failed = opts.ids
    .filter((id) => results.has(id) && !results.get(id).ok)
    .map((id) => {
      const r = results.get(id);
      return { id, status: r.status, message: r.message };
    });
  const summary = {
    ok,
    failed,
    skipped,
    fiveXX,
    stopped: stopped(),
    jobs: opts.jobs,
    seconds: Math.round((Date.now() - started) / 100) / 10,
  };
  log(JSON.stringify(summary));
  return summary;
}

export function exitCodeOf(summary) {
  if (summary.stopped) return 3;
  return summary.failed.length || summary.skipped.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`gen-images: ${e.message}`);
    process.exit(2);
  }
  generate(opts).then(
    (s) => process.exit(exitCodeOf(s)),
    (e) => {
      console.error(`gen-images: ${e.message}`);
      process.exit(2);
    },
  );
}

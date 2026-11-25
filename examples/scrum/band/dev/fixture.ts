/**
 * `band dev` 与验收用的夹具：排课组的第 46、47 两周（每周 scrum 工坊）。
 * 第 46 周是上一版；第 47 周按成员在图上点的纠正重出，三条改了的进「待确认」等会上确认，
 * 「上线没算 hotfix」那条没改，留在第 47 周上开着。当前成员是负责人王敏。
 * 进度地图是一个自包含的网页 `progress.html`（一个 topic 一张卡、三段进度条、todo），
 * 意见锚点是网页查看器实际会产的 `dom` 形状。
 */
import type { FixtureData } from "@kanyun-ai-infra/band-kernel/fixture";
import type { ThreadView } from "@kanyun-ai-infra/band-plugin-sdk";

const HTML = "text/html";
const JSON_MIME = "application/json";

const FORM = JSON.stringify({
  team: "排课组",
  start: "2026-11-09",
  sources: "GitLab paike/web、paike/api",
  topics: "结算改版\n排课提速",
});

/** 进度地图：一个 topic 一张卡，三段进度条，todo 明细，未归类。样式写在文件里（自包含）。 */
const map = (o: {
  week: number;
  span: string;
  settle: { done: number; live: number; left: number; total: number; delta: string };
  speed: { done: number; live: number; left: number; total: number; delta: string };
  settleTodos: [string, string][];
  speedTodos: [string, string][];
  unsorted: number;
}) => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>排课组 · 第 ${o.week} 周进度</title>
<style>
:root{--fg:#1c2330;--muted:#5b6472;--bg:#fbfaf6;--card:#fff;--line:#e3e0d8;--live:#4a7fd4;--done:#3f9a5f;--left:#ddd9cf}
@media (prefers-color-scheme: dark){:root{--fg:#e8e6e0;--muted:#a2a9b4;--bg:#171a1f;--card:#1f242b;--line:#2f353d;--live:#6f9be8;--done:#5cb47c;--left:#3a4048}}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,"PingFang SC",sans-serif;color:var(--fg);background:var(--bg)}
main{max-width:1100px;margin:0 auto;padding:32px 20px}
header{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline;margin:0 0 20px}
header b{font-size:22px}header span{color:var(--muted);font-size:14px}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(300px,1fr))}
@media (max-width:600px){.grid{grid-template-columns:1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px}
.card h3{margin:0 0 4px;font-size:17px}.card p{margin:0 0 10px;color:var(--muted);font-size:14px}
.bar{display:flex;height:10px;border-radius:5px;overflow:hidden;background:var(--left);margin:8px 0}
.bar i{display:block}.bar .live{background:var(--live)}.bar .done{background:var(--done)}
.num{font-size:13px;color:var(--muted);margin:0 0 10px}
ul{margin:0;padding-left:18px;font-size:14px;line-height:1.8}
</style></head><body><main>
<header><b>排课组 · 第 ${o.week} 周进度</b><span>${o.span} · 来源 GitLab paike/web、paike/api</span></header>
<div class="grid">
<div class="card" data-at="settle"><h3>结算改版</h3><p>月底前上线新结算页</p>
<div class="bar" data-at="settle-bar"><i class="live" style="width:${(o.settle.live / o.settle.total) * 100}%"></i><i class="done" style="width:${(o.settle.done / o.settle.total) * 100}%"></i></div>
<div class="num" data-at="settle-num">${o.settle.done + o.settle.live}/${o.settle.total}${o.settle.delta ? ` · ${o.settle.delta}` : ""}</div>
<ul>${o.settleTodos.map(([t, at]) => `<li data-at="${at}">${t}</li>`).join("")}</ul></div>
<div class="card" data-at="speed"><h3>排课提速</h3><p>排课首屏 2 秒内</p>
<div class="bar" data-at="speed-bar"><i class="live" style="width:${(o.speed.live / o.speed.total) * 100}%"></i><i class="done" style="width:${(o.speed.done / o.speed.total) * 100}%"></i></div>
<div class="num" data-at="speed-num">${o.speed.done + o.speed.live}/${o.speed.total}${o.speed.delta ? ` · ${o.speed.delta}` : ""}</div>
<ul>${o.speedTodos.map(([t, at]) => `<li data-at="${at}">${t}</li>`).join("")}</ul></div>
<div class="card" data-at="unsorted"><h3>未归类</h3><p data-at="unsorted-num">${o.unsorted} 个 MR 推不出归属</p></div>
</div></main></body></html>`;

const V46 = map({
  week: 46,
  span: "11-10 → 11-17",
  settle: { done: 2, live: 2, left: 5, total: 9, delta: "" },
  speed: { done: 1, live: 1, left: 3, total: 5, delta: "" },
  settleTodos: [
    ["找财务对结算口径 · 陈一 · 进行中", "settle-todo"],
    ["结算页前端 · 林晓 · 已上线", "settle-fe"],
  ],
  speedTodos: [["首屏接口缓存 · 周航 · 进行中", "speed-cache"]],
  unsorted: 4,
});

const V47 = map({
  week: 47,
  span: "11-17 → 11-24",
  settle: { done: 4, live: 2, left: 3, total: 9, delta: "本周 +2" },
  speed: { done: 3, live: 1, left: 4, total: 8, delta: "本周 +2（含 MR !212）" },
  settleTodos: [
    ["找财务对结算口径 · 陈一 · 完成（人工确认）", "settle-todo"],
    ["结算页前端 · 林晓 · 已上线", "settle-fe"],
  ],
  speedTodos: [["首屏接口缓存 · 周航 · 已完成", "speed-cache"]],
  unsorted: 3,
});

const bytes = (s: string) => new TextEncoder().encode(s).byteLength;
const sha = (c: string) => c.repeat(64);

const version = (id: string, c: string, html: string, at: string) => ({
  id,
  artifactId: "art_progress",
  hash: sha(c),
  entries: [
    {
      path: "progress.html",
      sha256: sha(c),
      size: bytes(html),
      mime: HTML,
      storage: "store" as const,
      ref: `store:progress.html:${c}`,
    },
  ],
  provenance: [{ inputs: [], at }],
  author: { kind: "agent" as const, id: "rondo" },
  createdAt: at,
});

/** 网页查看器只产 `dom` 锚点（点选元素或拖框），夹具照这个形状造，别用 `text-range`。 */
const domThread = (
  mark: number,
  versionId: string,
  at: string,
  tag: string,
  exact: string,
  excerpt: string,
  status: ThreadView["status"],
  createdBy = "chen",
): ThreadView => ({
  id: `thr_${mark}`,
  projectId: "prj_scrum",
  runId: "run_scrum",
  artifactId: "art_progress",
  anchorId: `anc_${mark}`,
  mark,
  status,
  createdBy: { kind: "human", id: createdBy },
  createdAt: "2026-11-16T10:00:00.000Z",
  updatedAt: "2026-11-17T09:00:00.000Z",
  anchor: {
    id: `anc_${mark}`,
    versionId,
    kind: "dom",
    payload: {
      page: "progress.html",
      tag,
      text: exact,
      label: `「${exact}」`,
      domPath: `html>body>main>${tag}`,
      uniqueId: `fixture-${mark}`,
    },
    snapshot: exact,
  },
  excerpt,
});

export const fixture: FixtureData = {
  projectId: "prj_scrum",
  runId: "run_scrum",
  versions: [
    version("ver_progress_46", "46", V46, "2026-11-10T09:00:00.000Z"),
    version("ver_progress_47", "47", V47, "2026-11-17T09:00:00.000Z"),
  ],
  files: {
    ver_progress_46: { "progress.html": V46, "form.json": FORM },
    ver_progress_47: { "progress.html": V47, "form.json": FORM },
  },
  artifacts: [
    {
      id: "art_progress",
      name: "进度地图",
      artifactType: "progress",
      stage: "progress",
      key: "main",
    },
  ],
  stages: [
    {
      stage: "setup",
      name: "建团队",
      kind: "human",
      status: "approved",
      versionId: "ver_progress_46",
    },
    { stage: "plan", name: "目标与 todo", kind: "agent", gated: true, status: "approved" },
    {
      stage: "progress",
      name: "进度地图",
      kind: "agent",
      gated: false,
      status: "approved",
      versionId: "ver_progress_47",
    },
    { stage: "report", name: "汇报结论", kind: "agent", gated: true, status: "in_review" },
    { stage: "meeting", name: "本周纪要", kind: "agent", status: "blocked" },
  ],
  gates: [
    { stage: "plan", status: "approved", approvedBy: ["wang"] },
    { stage: "report", status: "in_review", approvedBy: [] },
  ],
  members: [
    { actor: { kind: "human", id: "wang" }, displayName: "王敏", roles: ["lead"] },
    { actor: { kind: "human", id: "lin" }, displayName: "林晓", roles: ["member"] },
    { actor: { kind: "human", id: "chen" }, displayName: "陈一", roles: ["member"] },
    { actor: { kind: "human", id: "zhou" }, displayName: "周航", roles: ["member"] },
    { actor: { kind: "agent", id: "rondo" }, displayName: "Rondo", roles: [] },
  ],
  threads: [
    domThread(
      1,
      "ver_progress_46",
      "speed-num",
      "div",
      "1/5 · 本周 +1",
      "排课提速的剩余少算了 2 条 issue",
      "resolved",
      "zhou",
    ),
    domThread(
      2,
      "ver_progress_46",
      "settle-todo",
      "li",
      "找财务对结算口径 · 陈一 · 进行中",
      "这条已经聊完，可以标完成",
      "awaiting_confirm",
      "chen",
    ),
    domThread(
      3,
      "ver_progress_46",
      "speed-bar",
      "div",
      "2/5 · 本周 +1",
      "MR !212 归错了，应该算在「排课提速」",
      "awaiting_confirm",
      "lin",
    ),
    domThread(
      4,
      "ver_progress_46",
      "unsorted-num",
      "p",
      "4 个 MR 推不出归属",
      "「上线」没算 hotfix 分支的发布",
      "open",
      "zhou",
    ),
  ],
};

export const member = {
  id: "wang",
  displayName: "负责人 · 王敏",
  roles: ["lead"],
  permissions: ["comment", "submit-change", "confirm", "approve"],
};

/** 进项目页时聚焦的版本。 */
export const focus = "ver_progress_47";

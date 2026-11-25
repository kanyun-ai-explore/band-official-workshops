/**
 * `band dev` 与验收用的夹具：一张「春季读书会」海报。
 * 先有一份「写需求」表单交成的 brief；出三版（扇出候选，稳妥 / 强对比 / 有个性）三份内容一样、只换版式与配色，主理选了「强对比」；
 * 定稿是按意见改过的一版（第二版）。当前成员是主理。
 * 意见：第一版上落在「春季读书会」标题上的一条（已确认解决），第二版上落在落款上的一条（待确认）；
 * 锚点是网页查看器实际会产的 `dom` 形状（`band dev` 里没有壳页去定位元素，标记可能显示为未落位，属于工具现状）。
 * 稿子是自包含的网页文件 `index.html`，样式写在文件里。
 */
import type { FixtureData } from "@kanyun-ai-infra/band-kernel/fixture";
import type { ThreadView } from "@kanyun-ai-infra/band-plugin-sdk";

const HTML = "text/html";
const TITLE = "春季读书会";
const FOOT_V1 = "主办：图书角 · 联系：群里找小周";
const FOOT_V2 = "主办：图书角 · 报名：群里找小周 · 免费";

const page = (css: string, body: string) =>
  `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="band-kind" content="poster"><style>${css}</style></head><body>${body}</body></html>`;

const poster = (bg: string, fg: string, accent: string, foot: string, titleSize: number) =>
  page(
    `body{margin:0;background:${bg};color:${fg};font-family:system-ui,"PingFang SC",sans-serif}main{width:900px;height:1200px;padding:72px;display:grid;grid-template-rows:auto 1fr auto auto;gap:40px;box-sizing:border-box}h1{font-size:${titleSize}px;margin:0}.hero{background:${accent};border-radius:24px}p{font-size:32px;margin:0}.foot{font-size:22px}`,
    `<main><h1>${TITLE}</h1><div class="hero"></div><p>4 月 12 日 · 周六下午 · 图书角</p><p class="foot">${foot}</p></main>`,
  );

const CANDIDATES = [
  { key: "calm", name: "稳妥", html: poster("#ffffff", "#1c2330", "#dbe4f5", FOOT_V1, 72), c: "c" },
  {
    key: "bold",
    name: "强对比",
    html: poster("#1f3a6b", "#ffffff", "#e8643d", FOOT_V1, 108),
    c: "b",
  },
  {
    key: "play",
    name: "有个性",
    html: poster("#f6efe3", "#2b2118", "#3a7d6b", FOOT_V1, 88),
    c: "p",
  },
] as const;

const REFINED_1 = CANDIDATES[1].html;
const REFINED_2 = poster("#1f3a6b", "#ffffff", "#e8643d", FOOT_V2, 108);

const FORM = JSON.stringify({
  kind: "poster",
  title: TITLE,
  audience: "社区居民，多数是家长和老人",
  points: "4 月 12 日周六下午两点\n图书角\n免费\n报名找小周",
});

const bytes = (s: string) => new TextEncoder().encode(s).byteLength;
const sha = (c: string) => c.repeat(64);

const entry = (c: string, html: string) => ({
  path: "index.html",
  sha256: sha(c),
  size: bytes(html),
  mime: HTML,
  storage: "store" as const,
  ref: `store:index.html:${c}`,
});

const version = (
  id: string,
  artifactId: string,
  c: string,
  html: string,
  at: string,
  meta?: Record<string, string>,
) => ({
  id,
  artifactId,
  hash: sha(c),
  entries: [entry(c, html)],
  provenance: [{ inputs: [], at }],
  author: { kind: "agent" as const, id: "rondo" },
  createdAt: at,
  ...(meta ? { meta } : {}),
});

/** 「写需求」表单交成的 brief 版本：只有一份 `form.json`。 */
const briefVersion = (at: string) => ({
  id: "ver_brief_1",
  artifactId: "art_brief",
  hash: sha("a"),
  entries: [
    {
      path: "form.json",
      sha256: sha("a"),
      size: bytes(FORM),
      mime: "application/json",
      storage: "store" as const,
      ref: "store:form.json:a",
    },
  ],
  provenance: [{ inputs: [], at }],
  author: { kind: "human" as const, id: "lin" },
  createdAt: at,
});

/** 网页查看器只产 `dom` 锚点（点选元素或拖框），夹具照这个形状造，别用 `text-range`。 */
const domThread = (
  mark: number,
  versionId: string,
  artifactId: string,
  exact: string,
  tag: string,
  excerpt: string,
  status: ThreadView["status"],
): ThreadView => ({
  id: `thr_${mark}`,
  projectId: "prj_poster",
  runId: "run_poster_2",
  artifactId,
  anchorId: `anc_${mark}`,
  mark,
  status,
  createdBy: { kind: "human", id: "lin" },
  createdAt: "2026-11-05T10:00:00.000Z",
  updatedAt: "2026-11-05T10:00:00.000Z",
  anchor: {
    id: `anc_${mark}`,
    versionId,
    kind: "dom",
    payload: {
      page: "index.html",
      tag,
      text: exact,
      label: `${tag === "h1" ? "标题" : "文字"}「${exact}」`,
      domPath: `html>body>main>${tag}`,
      uniqueId: `fixture-${mark}`,
    },
    snapshot: exact,
  },
  excerpt,
});

export const fixture: FixtureData = {
  projectId: "prj_poster",
  runId: "run_poster_2",
  versions: [
    briefVersion("2026-11-05T07:30:00.000Z"),
    ...CANDIDATES.map((k) =>
      version(`ver_draft_${k.key}`, `art_draft_${k.key}`, k.c, k.html, "2026-11-05T08:00:00.000Z", {
        note: k.name,
      }),
    ),
    version("ver_refine_1", "art_refine", "1", REFINED_1, "2026-11-05T09:00:00.000Z"),
    version("ver_refine_2", "art_refine", "2", REFINED_2, "2026-11-05T09:40:00.000Z"),
  ],
  files: {
    ver_brief_1: { "form.json": FORM },
    ...Object.fromEntries(CANDIDATES.map((k) => [`ver_draft_${k.key}`, { "index.html": k.html }])),
    ver_refine_1: { "index.html": REFINED_1 },
    ver_refine_2: { "index.html": REFINED_2 },
  },
  artifacts: [
    { id: "art_brief", name: "设计需求", artifactType: "brief", stage: "brief", key: "main" },
    ...CANDIDATES.map((k) => ({
      id: `art_draft_${k.key}`,
      name: `海报 · ${k.name}`,
      artifactType: "visual",
      stage: "draft",
      key: k.key,
    })),
    { id: "art_refine", name: "海报", artifactType: "visual", stage: "refine", key: "main" },
  ],
  stages: [
    {
      stage: "brief",
      name: "写需求",
      kind: "human",
      status: "approved",
      versionId: "ver_brief_1",
    },
    {
      stage: "draft",
      name: "出三版",
      kind: "agent",
      status: "approved",
      versionId: "ver_draft_bold",
    },
    {
      stage: "refine",
      name: "定稿",
      kind: "agent",
      gated: true,
      status: "in_review",
      versionId: "ver_refine_2",
    },
  ],
  gates: [
    {
      stage: "draft",
      status: "approved",
      approvedBy: ["lin"],
      approvals: [{ userId: "lin", key: "bold" }],
    },
    { stage: "refine", status: "in_review", approvedBy: [] },
  ],
  members: [
    { actor: { kind: "human", id: "lin" }, displayName: "林主理", roles: ["lead"] },
    { actor: { kind: "human", id: "he" }, displayName: "何设计", roles: ["designer"] },
    { actor: { kind: "agent", id: "rondo" }, displayName: "Rondo", roles: [] },
  ],
  threads: [
    domThread(1, "ver_refine_1", "art_refine", TITLE, "h1", "标题再大一点", "resolved"),
    domThread(
      2,
      "ver_refine_2",
      "art_refine",
      "报名：群里找小周",
      "p",
      "落款里补上「免费」，已改，请确认",
      "awaiting_confirm",
    ),
  ],
};

export const member = {
  id: "lin",
  displayName: "主理 · 林主理",
  roles: ["lead"],
  permissions: ["comment", "submit-change", "confirm", "approve", "publish"],
};

/** 进项目页时聚焦的版本。 */
export const focus = "ver_refine_2";

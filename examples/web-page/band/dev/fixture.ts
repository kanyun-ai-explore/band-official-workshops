/**
 * `band dev` 与验收用的夹具：一张「春季读书会」活动页（网页工坊，单阶段）。
 * 第一版是 Rondo 按建项目那句话做的；负责人在标题上提了一条意见，第二版按意见改过、正在等负责人确认与批准。
 * 当前成员是负责人。稿子是一个自包含的网页文件 `index.html`，样式写在文件里；意见锚点是网页查看器实际会产的 `dom` 形状。
 */
import type { FixtureData } from "@kanyun-ai-infra/band-kernel/fixture";
import type { ThreadView } from "@kanyun-ai-infra/band-plugin-sdk";

const HTML = "text/html";
const TITLE = "春季读书会";
const FOOT_V1 = "主办：图书角";
const FOOT_V2 = "主办：图书角 · 报名：群里找小周 · 免费";

const page = (title: string, body: string, foot: string) =>
  `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${title}</title><style>body{margin:0;font-family:system-ui,"PingFang SC",sans-serif;color:#1c2330;background:#fbfaf6}main{max-width:720px;margin:0 auto;padding:48px 24px}h1{font-size:44px;margin:0 0 16px}p{font-size:18px;line-height:1.7;margin:0 0 12px}.hero{height:12px;background:#e8643d;border-radius:6px;margin:24px 0}.foot{font-size:14px;color:#5b6472}</style></head><body><main><h1>${title}</h1><p>${body}</p><div class="hero"></div><p class="foot">${foot}</p></main></body></html>`;

const V1 = page(TITLE, "4 月 12 日 · 周六下午两点 · 图书角", FOOT_V1);
const V2 = page(
  TITLE,
  "4 月 12 日 · 周六下午两点 · 图书角<br>带上你最近在读的一本书，来交换推荐。",
  FOOT_V2,
);

const bytes = (s: string) => new TextEncoder().encode(s).byteLength;
const sha = (c: string) => c.repeat(64);

const version = (id: string, c: string, html: string, at: string) => ({
  id,
  artifactId: "art_page",
  hash: sha(c),
  entries: [
    {
      path: "index.html",
      sha256: sha(c),
      size: bytes(html),
      mime: HTML,
      storage: "store" as const,
      ref: `store:index.html:${c}`,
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
  exact: string,
  tag: string,
  excerpt: string,
  status: ThreadView["status"],
): ThreadView => ({
  id: `thr_${mark}`,
  projectId: "prj_page",
  runId: "run_page",
  artifactId: "art_page",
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
  projectId: "prj_page",
  runId: "run_page",
  versions: [
    version("ver_page_1", "1", V1, "2026-11-05T08:00:00.000Z"),
    version("ver_page_2", "2", V2, "2026-11-05T09:00:00.000Z"),
  ],
  files: {
    ver_page_1: { "index.html": V1 },
    ver_page_2: { "index.html": V2 },
  },
  artifacts: [{ id: "art_page", name: "网页", artifactType: "page", stage: "make", key: "main" }],
  stages: [
    {
      stage: "make",
      name: "做网页",
      kind: "agent",
      gated: true,
      status: "in_review",
      versionId: "ver_page_2",
    },
  ],
  gates: [{ stage: "make", status: "in_review", approvedBy: [] }],
  members: [
    { actor: { kind: "human", id: "lin" }, displayName: "林负责人", roles: ["owner"] },
    { actor: { kind: "human", id: "zhou" }, displayName: "周同学", roles: ["author"] },
    { actor: { kind: "agent", id: "rondo" }, displayName: "Rondo", roles: [] },
  ],
  threads: [
    domThread(1, "ver_page_1", TITLE, "h1", "标题再大一点，一眼看到", "resolved"),
    domThread(
      2,
      "ver_page_2",
      "报名：群里找小周",
      "p",
      "页脚补上报名方式和「免费」，已改，请确认",
      "awaiting_confirm",
    ),
  ],
};

export const member = {
  id: "lin",
  displayName: "负责人 · 林负责人",
  roles: ["owner"],
  permissions: ["comment", "submit-change", "confirm", "approve"],
};

/** 进项目页时聚焦的版本。 */
export const focus = "ver_page_2";

/**
 * `band dev` 用的夹具：先是三版色调概念稿（扇出候选，门禁 `per: pick`），美术指导已经选了「夜航」，
 * 其余两版标「不用了」；再是按夜航出的主视觉两版。第二版换了海报（cover.jpg 的哈希变了），线稿没动。
 * 图片是仓库里的 SVG 插画渲染出的 JPEG，以 `{ url }` 引用，band dev 直接从仓库伺服。
 * 意见：第一版海报上框的标题区（第二版里标「已改」）、第二版海报上的一处与一块、线稿上一处，
 * 还有一条拆包前 viewer-media 存的旧点位意见（照读成一点）。
 */
import type { FixtureData } from "@kanyun-ai-infra/band-kernel/fixture";
import type { Anchor, ThreadView } from "@kanyun-ai-infra/band-plugin-sdk";

const sha = (c: string) => c.repeat(64);

const entry = (path: string, c: string, size: number) => ({
  path,
  sha256: sha(c),
  size,
  mime: "image/jpeg",
  storage: "store" as const,
  ref: `${path}-${c}`,
});

const version = (id: string, cover: string, at: string) => ({
  id,
  artifactId: "art_keyart",
  hash: sha(cover === "a" ? "1" : "2"),
  entries: [entry("cover.jpg", cover, 52000), entry("sketch.jpg", "s", 54000)],
  provenance: [{ inputs: [], at }],
  author: { kind: "agent" as const, id: "rondo" },
  createdAt: at,
});

const thread = (
  mark: number,
  anchor: Omit<Anchor, "id">,
  excerpt: string,
  status: ThreadView["status"] = "open",
): ThreadView => ({
  id: `thr_${mark}`,
  projectId: "prj_poster",
  runId: "run_poster_1",
  artifactId: "art_keyart",
  anchorId: `anc_${mark}`,
  mark,
  status,
  createdBy: { kind: "human", id: "dev" },
  createdAt: "2026-10-22T03:00:00.000Z",
  updatedAt: "2026-10-22T03:00:00.000Z",
  anchor: { id: `anc_${mark}`, ...anchor },
  excerpt,
});

const region = (
  versionId: string,
  path: string,
  label: string,
  rect: { x: number; y: number; w: number; h: number },
) => ({ versionId, kind: "region", payload: { path, label, rect } });

/** 概念稿：每个色调一份产物（扇出键），各一版一张图。 */
const CONCEPTS = [
  { key: "dawn", name: "晨光", note: "暖粉晨光，日出压在山后", c: "d" },
  { key: "noon", name: "正午", note: "高饱和蓝绿，白天出游感", c: "n" },
  { key: "night", name: "夜航", note: "深蓝夜色配月光，和标题对比最强", c: "m" },
] as const;

const conceptVersion = (k: (typeof CONCEPTS)[number]) => ({
  id: `ver_concept_${k.key}`,
  artifactId: `art_concept_${k.key}`,
  hash: sha(k.c),
  entries: [entry("concept.jpg", k.c, 44000)],
  provenance: [{ inputs: [], at: "2026-10-21T08:00:00.000Z" }],
  author: { kind: "agent" as const, id: "rondo" },
  createdAt: "2026-10-21T08:00:00.000Z",
  meta: { note: k.note },
});

export const fixture: FixtureData = {
  projectId: "prj_poster",
  runId: "run_poster_1",
  versions: [
    ...CONCEPTS.map(conceptVersion),
    version("ver_key_1", "a", "2026-10-22T01:00:00.000Z"),
    version("ver_key_2", "b", "2026-10-22T02:00:00.000Z"),
  ],
  files: {
    ...Object.fromEntries(
      CONCEPTS.map((k) => [
        `ver_concept_${k.key}`,
        { "concept.jpg": { url: new URL(`./concept-${k.key}.jpg`, import.meta.url).href } },
      ]),
    ),
    ver_key_1: {
      "cover.jpg": { url: new URL("./cover-1.jpg", import.meta.url).href },
      "sketch.jpg": { url: new URL("./sketch.jpg", import.meta.url).href },
    },
    ver_key_2: {
      "cover.jpg": { url: new URL("./cover-2.jpg", import.meta.url).href },
      "sketch.jpg": { url: new URL("./sketch.jpg", import.meta.url).href },
    },
  },
  threads: [
    thread(
      1,
      region("ver_key_1", "cover.jpg", "cover.jpg 上的一块", {
        x: 0.07,
        y: 0.13,
        w: 0.32,
        h: 0.21,
      }),
      "标题字重太重，压过了画面，换细一档",
    ),
    thread(
      2,
      region("ver_key_2", "cover.jpg", "cover.jpg 上的一块", {
        x: 0.63,
        y: 0.22,
        w: 0.14,
        h: 0.22,
      }),
      "太阳再往右下挪一点，留出标题的呼吸感",
    ),
    thread(
      3,
      region("ver_key_2", "cover.jpg", "cover.jpg 上的一处", { x: 0.22, y: 0.79, w: 0, h: 0 }),
      "帆船太小，放大到现在的 1.5 倍",
      "awaiting_confirm",
    ),
    thread(
      4,
      {
        versionId: "ver_key_1",
        kind: "plugin:@kanyun-ai-infra/band-viewer-media/point",
        payload: { path: "sketch.jpg", x: 0.7, y: 0.33 },
      },
      "线稿这里的山脊线断了",
    ),
  ],
  artifacts: [
    ...CONCEPTS.map((k) => ({
      id: `art_concept_${k.key}`,
      name: `概念稿 · ${k.name}`,
      artifactType: "concept",
      stage: "concept",
      key: k.key,
    })),
    { id: "art_keyart", name: "主视觉", artifactType: "keyart", stage: "keyart", key: "main" },
  ],
  stages: [
    { stage: "concept", status: "approved", versionId: "ver_concept_night" },
    { stage: "keyart", status: "in_review", versionId: "ver_key_2" },
  ],
  gates: [
    {
      stage: "concept",
      status: "approved",
      approvedBy: ["li"],
      approvals: [{ userId: "li", key: "night" }],
    },
    { stage: "keyart", status: "in_review", approvedBy: [] },
  ],
  members: [
    { actor: { kind: "human", id: "dev" }, displayName: "本地开发", roles: ["art-director"] },
    { actor: { kind: "human", id: "li" }, displayName: "李然", roles: ["art-director"] },
    { actor: { kind: "agent", id: "rondo" }, displayName: "Rondo", roles: [] },
  ],
};

/** 进项目页时聚焦的版本。 */
export const focus = "ver_key_2";

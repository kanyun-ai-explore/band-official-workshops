/**
 * `band dev` 与插件验收用的夹具：两个分镜版本。第一版带一张镜头图（s1.png）；第二版删掉了镜头 s2，
 * 挂在 s2 上的意见在第二版里应该解析成孤儿。两版成片的出处输入都是分镜第二版。
 * 另有两版成片（官方音视频查看器）：cut.webm 是 ffmpeg 用插画示例的主视觉推镜头生成的 12 秒片子，配音 vo.ogg 是正弦音；
 * 第二版的 cut.webm（仓库里的 cut-2.webm）调暖了色调，配音没动，用来看版本并排对比。以 `{ url }` 引用，band dev 直接从仓库伺服。
 * 意见：成片时间轴上两条、画面上框了一块的一条。
 */
import type { FixtureData } from "@kanyun-ai-infra/band-kernel/fixture";
import type { Anchor, ThreadView } from "@kanyun-ai-infra/band-plugin-sdk";

const shots = [
  { id: "s1", title: "开场：教室全景", start: 0, end: 4 },
  { id: "s2", title: "老师走上讲台", start: 4, end: 9 },
  { id: "s3", title: "黑板特写", start: 9, end: 15 },
];

const json = (v: unknown) => JSON.stringify(v);

const thread = (
  mark: number,
  artifactId: string,
  anchor: Omit<Anchor, "id">,
  excerpt: string,
  status: ThreadView["status"] = "open",
): ThreadView => ({
  id: `thr_${mark}`,
  projectId: "prj_video",
  runId: "run_video_1",
  artifactId,
  anchorId: `anc_${mark}`,
  mark,
  status,
  createdBy: { kind: "human", id: "dev" },
  createdAt: "2026-10-21T03:00:00.000Z",
  updatedAt: "2026-10-21T03:00:00.000Z",
  anchor: { id: `anc_${mark}`, ...anchor },
  excerpt,
});
const sha = (c: string) => c.repeat(64);

const moment = (
  seconds: number,
  label: string,
  rect?: { x: number; y: number; w: number; h: number },
) => ({
  versionId: "ver_cut_1",
  kind: "timecode",
  payload: { path: "cut.webm", seconds, label, ...(rect ? { rect } : {}) },
});

export const fixture: FixtureData = {
  projectId: "prj_video",
  runId: "run_video_1",
  versions: [
    {
      id: "ver_sb_1",
      artifactId: "art_storyboard",
      hash: sha("1"),
      entries: [
        {
          path: "storyboard.json",
          sha256: sha("a"),
          size: 200,
          mime: "application/json",
          storage: "git",
          ref: "c1",
        },
        // 镜头图：文件名等于镜头 id，墙按它配图（用夹具里那张 li.png）
        {
          path: "s1.png",
          sha256: "f".repeat(64),
          size: 1262,
          mime: "image/png",
          storage: "git",
          ref: "c1",
        },
      ],
      provenance: [{ inputs: ["ver_script_1"], at: "2026-10-21T00:00:00.000Z" }],
      author: { kind: "agent", id: "rondo" },
      createdAt: "2026-10-21T00:00:00.000Z",
    },
    {
      id: "ver_sb_2",
      artifactId: "art_storyboard",
      hash: sha("2"),
      entries: [
        {
          path: "storyboard.json",
          sha256: sha("b"),
          size: 150,
          mime: "application/json",
          storage: "git",
          ref: "c2",
        },
      ],
      provenance: [{ inputs: ["ver_script_1"], at: "2026-10-21T01:00:00.000Z" }],
      author: { kind: "agent", id: "rondo" },
      createdAt: "2026-10-21T01:00:00.000Z",
    },
    {
      id: "ver_cut_1",
      artifactId: "art_cut",
      hash: sha("3"),
      entries: [
        {
          path: "cut.webm",
          sha256: sha("c"),
          size: 76676,
          mime: "video/webm",
          storage: "store",
          ref: "cut-1",
        },
        {
          path: "vo.ogg",
          sha256: sha("d"),
          size: 11731,
          mime: "audio/ogg",
          storage: "store",
          ref: "vo-1",
        },
      ],
      provenance: [{ inputs: ["ver_sb_2"], at: "2026-10-21T02:00:00.000Z" }],
      author: { kind: "agent", id: "rondo" },
      createdAt: "2026-10-21T02:00:00.000Z",
    },
    {
      id: "ver_cut_2",
      artifactId: "art_cut",
      hash: sha("6"),
      entries: [
        {
          path: "cut.webm",
          sha256: sha("e"),
          size: 98877,
          mime: "video/webm",
          storage: "store",
          ref: "cut-2",
        },
        {
          path: "vo.ogg",
          sha256: sha("d"),
          size: 11731,
          mime: "audio/ogg",
          storage: "store",
          ref: "vo-1",
        },
      ],
      provenance: [{ inputs: ["ver_sb_2"], at: "2026-10-21T04:00:00.000Z" }],
      author: { kind: "agent", id: "rondo" },
      meta: { note: "调暖色调" },
      createdAt: "2026-10-21T04:00:00.000Z",
    },
  ],
  files: {
    ver_sb_1: {
      "storyboard.json": json({ format: "1920x1080", duration: 15, shots }),
      "s1.png": { url: new URL("./li.png", import.meta.url).href },
    },
    // 第二版删了 s2：开场拉长接上 s3（镜头表首尾相接，口径同 contracts 的 ShotListSchema），s3 仍从 9 秒起
    ver_sb_2: {
      "storyboard.json": json({
        format: "1920x1080",
        duration: 15,
        shots: [
          { id: "s1", title: "开场：教室全景", start: 0, end: 9 },
          { id: "s3", title: "黑板特写", start: 9, end: 15 },
        ],
      }),
    },
    ver_cut_1: {
      "cut.webm": { url: new URL("./cut.webm", import.meta.url).href },
      "vo.ogg": { url: new URL("./vo.ogg", import.meta.url).href },
    },
    ver_cut_2: {
      "cut.webm": { url: new URL("./cut-2.webm", import.meta.url).href },
      "vo.ogg": { url: new URL("./vo.ogg", import.meta.url).href },
    },
  },
  threads: [
    thread(4, "art_cut", moment(1.5, "cut.webm 0:01"), "开场停留再长一秒"),
    thread(5, "art_cut", moment(3.2, "cut.webm 0:03"), "这里配音和画面没对上"),
    thread(
      6,
      "art_cut",
      moment(6, "cut.webm 0:06 画面上的一块", { x: 0.13, y: 0.76, w: 0.1, h: 0.16 }),
      "帆船太小，推近时让它多停半秒",
    ),
  ],
  artifacts: [
    { id: "art_storyboard", name: "分镜", artifactType: "storyboard" },
    { id: "art_cut", name: "成片", artifactType: "cut" },
  ],
  stages: [
    { stage: "script", status: "approved" },
    { stage: "storyboard", status: "in_review", versionId: "ver_sb_1" },
    { stage: "render", status: "in_review", versionId: "ver_cut_1" },
  ],
  gates: [
    { stage: "storyboard", status: "in_review", approvedBy: [] },
    { stage: "render", status: "in_review", approvedBy: [] },
  ],
};

/** 进项目页时聚焦的版本。 */
export const focus = "ver_sb_1";

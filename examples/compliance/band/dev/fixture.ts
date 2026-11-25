/**
 * `band dev` 与验收用的夹具：双十一海报文案的两版石墨快照。
 * 第一版满是极限词和效果承诺；第二版文案作者按法务意见改过：「全网最低价」挪了位置（意见跟着原文走），
 * 「国家级品质」那段删了（挂在上面的意见报孤儿）。当前成员是法务。
 */
import type { FixtureData } from "@kanyun-ai-infra/band-kernel/fixture";
import type { ThreadView } from "@kanyun-ai-infra/band-plugin-sdk";

const MIME = "application/vnd.band.external+json";

const snapshot = (title: string, fetchedAt: string, blocks: [string, string, string][]) =>
  JSON.stringify({
    source: { platform: "shimo", url: "https://shimo.im/docs/double11-poster", title, fetchedAt },
    blocks: blocks.map(([id, kind, text]) => ({ id, kind, text })),
  });

const version = (id: string, c: string, at: string, sourceRevision: string) => ({
  id,
  artifactId: "art_copy",
  hash: c.repeat(64),
  entries: [
    {
      path: "poster.json",
      sha256: c.repeat(64),
      size: 600,
      mime: MIME,
      storage: "external" as const,
      ref: "shimo:double11-poster",
      sourceRevision,
    },
  ],
  provenance: [{ inputs: [], at }],
  author: { kind: "agent" as const, id: "rondo" },
  createdAt: at,
});

/** 法务在第一版上开的意见（开在原文那几个字上）。 */
const thread = (
  id: string,
  mark: number,
  payload: { blockId: string; start: number; end: number; quote: string },
  excerpt: string,
): ThreadView => ({
  id,
  projectId: "prj_compliance",
  runId: "run_double11",
  artifactId: "art_copy",
  anchorId: `anc_${id}`,
  mark,
  status: "open",
  createdBy: { kind: "human", id: "fawu" },
  createdAt: "2026-10-20T09:00:00.000Z",
  updatedAt: "2026-10-20T09:00:00.000Z",
  anchor: {
    id: `anc_${id}`,
    versionId: "ver_copy_1",
    kind: "external-block",
    payload: { path: "poster.json", ...payload, label: payload.quote },
  },
  excerpt,
});

export const fixture: FixtureData = {
  projectId: "prj_compliance",
  runId: "run_double11",
  versions: [
    version("ver_copy_1", "1", "2026-10-20T08:00:00.000Z", "r41"),
    version("ver_copy_2", "2", "2026-10-21T08:00:00.000Z", "r57"),
  ],
  files: {
    ver_copy_1: {
      "poster.json": snapshot("双十一海报文案", "2026-10-20T08:00:00Z", [
        ["h1", "heading", "双十一狂欢：护发精华买一送一"],
        ["p1", "paragraph", "全网最低价，买到就是赚到。原价 299 元，活动价 ¥99 起。"],
        ["p2", "paragraph", "国家级品质，坚持使用保证根治脱发。"],
        ["l1", "list-item", "100% 天然植物萃取"],
        ["l2", "list-item", "顺丰包邮，7 天无理由退换"],
        ["q1", "quote", "「用了两周，发际线回来了。」——来自用户评价"],
      ]),
    },
    ver_copy_2: {
      "poster.json": snapshot("双十一海报文案", "2026-10-21T08:00:00Z", [
        ["h1", "heading", "双十一狂欢：护发精华买一送一"],
        ["p1", "paragraph", "限时特惠：全网最低价，买到就是赚到。原价 299 元，活动价 ¥99 起。"],
        ["l1", "list-item", "天然植物萃取，温和不刺激"],
        ["l2", "list-item", "顺丰包邮，7 天无理由退换"],
        ["q1", "quote", "「用了两周，头发明显没那么油了。」——来自用户评价"],
      ]),
    },
  },
  artifacts: [{ id: "art_copy", name: "双十一海报文案", artifactType: "copy" }],
  members: [
    { actor: { kind: "human", id: "fawu" }, displayName: "陈律", roles: ["legal"] },
    { actor: { kind: "agent", id: "rondo" }, displayName: "Rondo", roles: [] },
  ],
  threads: [
    thread(
      "thr_1",
      1,
      { blockId: "p1", start: 0, end: 5, quote: "全网最低价" },
      "「最低价」要有比价依据，建议删掉",
    ),
    thread(
      "thr_2",
      2,
      { blockId: "p2", start: 0, end: 3, quote: "国家级" },
      "「国家级」「根治」都不能用",
    ),
  ],
};

export const member = {
  id: "fawu",
  displayName: "法务 · 陈律",
  roles: ["legal"],
  permissions: ["comment", "submit-change", "confirm", "approve"],
};

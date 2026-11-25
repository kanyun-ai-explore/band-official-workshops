/**
 * `band dev` 与验收用的夹具：一份《Q3 运营复盘报告》（类型：报告）。
 * 文稿是按意见改过的第 2 版（第 1 版带一句没有口径的数字），当前在等主管批；批准的这一版就是定稿，没有单独的定稿阶段。
 * 当前成员是主管。已经有一条意见开在第 1 版「增长明显」上，Rondo 按它改成了第 2 版。
 */
import type { FixtureData } from "@kanyun-ai-infra/band-kernel/fixture";
import type { ThreadView } from "@kanyun-ai-infra/band-plugin-sdk";

const MD = "text/markdown";
const JSON_MIME = "application/json";

const FORM = JSON.stringify({
  docType: "report",
  title: "Q3 运营复盘报告",
  audience: "部门负责人和上级主管",
  points: "本季度目标完成情况\n两个主要问题\n下季度计划",
});

const DRAFT = `# Q3 运营复盘报告

## 结论

本季度整体目标基本完成，用户增长明显，但留存和转化还有差距。

## 背景

本报告面向部门负责人和上级主管，复盘第三季度运营目标的完成情况。

## 数据与分析

- 目标完成情况：本季度各项目标以完成为主，个别目标略有差距。
- 新增用户环比增长明显，主要来自活动拉新。

## 问题

1. 次月留存低于预期，新用户首周流失集中。
2. 活动转化链路过长，下单前流失多。

## 下一步

1. 下季度优化新用户首周引导。
2. 缩短活动转化链路，上线前先做小流量验证。
`;

const DRAFT_V2 = `# Q3 运营复盘报告

## 结论

本季度 5 项目标完成 4 项，新增用户环比增长 18%，但次月留存和活动转化还有差距。

## 背景

本报告面向部门负责人和上级主管，复盘第三季度运营目标的完成情况。

## 数据与分析

- 目标完成情况：本季度各项目标以完成为主，个别目标略有差距。
- 新增用户 9 月环比 8 月增长 18%，主要来自活动拉新。

## 问题

1. 次月留存低于预期，新用户首周流失集中。
2. 活动转化链路过长，下单前流失多。

## 下一步

1. 下季度优化新用户首周引导。
2. 缩短活动转化链路，上线前先做小流量验证。
`;

const bytes = (s: string) => new TextEncoder().encode(s).byteLength;

const entry = (path: string, c: string, size: number, mime: string) => ({
  path,
  sha256: c.repeat(64),
  size,
  mime,
  storage: "store" as const,
  ref: `store:${path}`,
});

const version = (
  id: string,
  artifactId: string,
  c: string,
  at: string,
  entries: ReturnType<typeof entry>[],
  author: { kind: "human" | "agent"; id: string },
) => ({
  id,
  artifactId,
  hash: c.repeat(64),
  entries,
  provenance: [{ inputs: [], at }],
  author,
  createdAt: at,
});

const quoteStart = DRAFT.indexOf("增长明显");

const thread: ThreadView = {
  id: "thr_1",
  projectId: "prj_doc",
  runId: "run_q3",
  artifactId: "art_draft",
  anchorId: "anc_thr_1",
  mark: 1,
  status: "open",
  createdBy: { kind: "human", id: "shen" },
  createdAt: "2026-11-05T09:00:00.000Z",
  updatedAt: "2026-11-05T09:00:00.000Z",
  anchor: {
    id: "anc_thr_1",
    versionId: "ver_draft_1",
    kind: "text-range",
    payload: {
      path: "manuscript.md",
      label: "增长明显",
      quote: { exact: "增长明显", prefix: "新增用户环比" },
      pos: { start: quoteStart, end: quoteStart + 4 },
    },
    snapshot: "增长明显",
  },
  excerpt: "写具体：增长多少，哪个月比哪个月",
};

export const fixture: FixtureData = {
  projectId: "prj_doc",
  runId: "run_q3",
  versions: [
    version(
      "ver_brief_1",
      "art_brief",
      "1",
      "2026-11-05T08:00:00.000Z",
      [entry("form.json", "a", bytes(FORM), JSON_MIME)],
      { kind: "human", id: "zhou" },
    ),
    version(
      "ver_draft_1",
      "art_draft",
      "2",
      "2026-11-05T08:10:00.000Z",
      [entry("manuscript.md", "b", bytes(DRAFT), MD)],
      { kind: "agent", id: "rondo" },
    ),
    version(
      "ver_draft_2",
      "art_draft",
      "3",
      "2026-11-05T09:30:00.000Z",
      [entry("manuscript.md", "c", bytes(DRAFT_V2), MD)],
      { kind: "agent", id: "rondo" },
    ),
  ],
  files: {
    ver_brief_1: { "form.json": FORM },
    ver_draft_1: { "manuscript.md": DRAFT },
    ver_draft_2: { "manuscript.md": DRAFT_V2 },
  },
  artifacts: [
    { id: "art_brief", name: "需求", artifactType: "brief", stage: "brief" },
    { id: "art_draft", name: "文稿", artifactType: "draft", stage: "draft" },
  ],
  stages: [
    { stage: "brief", name: "写需求", kind: "human", status: "approved", versionId: "ver_brief_1" },
    {
      stage: "draft",
      name: "文稿",
      kind: "agent",
      gated: true,
      status: "in_review",
      versionId: "ver_draft_2",
    },
  ],
  members: [
    { actor: { kind: "human", id: "shen" }, displayName: "沈主管", roles: ["manager"] },
    { actor: { kind: "human", id: "zhou" }, displayName: "周运营", roles: ["author"] },
    { actor: { kind: "agent", id: "rondo" }, displayName: "Rondo", roles: [] },
  ],
  threads: [thread],
};

export const member = {
  id: "shen",
  displayName: "主管 · 沈主管",
  roles: ["manager"],
  permissions: ["comment", "submit-change", "confirm", "approve"],
};

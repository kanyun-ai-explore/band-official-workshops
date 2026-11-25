/**
 * `band dev` 与验收用的夹具：一份三年级《分数的初步认识》教案（变体：教案）。
 * 原稿第一版带错别字、绝对化口径、没出处的数据、没写作业；定稿是按意见改过的一版。
 * 当前成员是审校。清单面板扫原稿，已经有一条意见开在「使学生理解」上。
 */
import type { FixtureData } from "@kanyun-ai-infra/band-kernel/fixture";
import type { ThreadView } from "@kanyun-ai-infra/band-plugin-sdk";

const MD = "text/markdown";
const JSON_MIME = "application/json";

const SOURCE = `# 分数的初步认识

## 教学目标

使学生理解分数的意义，做为后续学习的基础。研究表明，三年级是学习分数的最佳时期。

## 教学重点和难点

重点：认识几分之一。难点：理解平均分是分数的前提。

## 教学过程

本教案用第一课时。

1. 导入（5 分钟）：把一个苹果平均分给两个人，每人得到多少？
2. 新授（20 分钟）：用折纸认识二分之一、四分之一，学生以经能说出分母分子的含义。
3. 练习（15 分钟）：完成课本第 12 页，正确率应达到 100%。
`;

const FINAL = `# 分数的初步认识

## 教学目标

能用自己的话说出分数的意义，并用折纸表示二分之一和四分之一，作为后续学习的基础。

## 教学重点和难点

重点：认识几分之一。难点：理解平均分是分数的前提。

## 教学过程

1. 导入（5 分钟）：把一个苹果平均分给两个人，每人得到多少？
2. 新授（20 分钟）：用折纸认识二分之一、四分之一，学生已经能说出分母分子的含义。
3. 练习（15 分钟）：完成课本第 12 页，正确率达到八成以上。

## 作业

完成课本第 13 页第 1、2 题，并用一张纸折出三分之一。
`;

const FINDINGS = `# 机审问题清单：教案《分数的初步认识》

共 6 处：口径 2、错别字 2、事实 1、缺失项 1。

## 口径
- 「使学生理解」：目标要写成学生能做到的事。
- 「正确率应达到 100%」：绝对化指标，建议改成「八成以上」。

## 错别字
- 「做为」应为「作为」；「以经」应为「已经」。

## 事实
- 「研究表明，三年级是学习分数的最佳时期」：没有出处，待核实。

## 缺失项
- 没有「作业」部分，建议放在教学过程之后。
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

const FORM = JSON.stringify({ variant: "lesson-plan", title: "三年级《分数的初步认识》教案" });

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

const quoteStart = SOURCE.indexOf("使学生理解");

const thread: ThreadView = {
  id: "thr_1",
  projectId: "prj_review",
  runId: "run_fraction",
  artifactId: "art_source",
  anchorId: "anc_thr_1",
  mark: 1,
  status: "open",
  createdBy: { kind: "human", id: "shen" },
  createdAt: "2026-11-05T09:00:00.000Z",
  updatedAt: "2026-11-05T09:00:00.000Z",
  anchor: {
    id: "anc_thr_1",
    versionId: "ver_source_1",
    kind: "text-range",
    payload: {
      path: "manuscript.md",
      label: "使学生理解",
      quote: { exact: "使学生理解", prefix: "## 教学目标\n\n" },
      pos: { start: quoteStart, end: quoteStart + 5 },
    },
    snapshot: "使学生理解",
  },
  excerpt: "目标要写成学生能做到的事",
};

export const fixture: FixtureData = {
  projectId: "prj_review",
  runId: "run_fraction",
  versions: [
    version(
      "ver_source_1",
      "art_source",
      "1",
      "2026-11-05T08:00:00.000Z",
      [
        entry("form.json", "a", bytes(FORM), JSON_MIME),
        entry("manuscript.md", "b", bytes(SOURCE), MD),
      ],
      { kind: "human", id: "zhou" },
    ),
    version(
      "ver_findings_1",
      "art_findings",
      "2",
      "2026-11-05T08:10:00.000Z",
      [entry("findings.md", "c", bytes(FINDINGS), MD)],
      { kind: "agent", id: "rondo" },
    ),
    version(
      "ver_final_1",
      "art_final",
      "3",
      "2026-11-05T09:30:00.000Z",
      [entry("manuscript.md", "d", bytes(FINAL), MD)],
      { kind: "agent", id: "rondo" },
    ),
  ],
  files: {
    ver_source_1: { "form.json": FORM, "manuscript.md": SOURCE },
    ver_findings_1: { "findings.md": FINDINGS },
    ver_final_1: { "manuscript.md": FINAL },
  },
  artifacts: [
    { id: "art_source", name: "原稿", artifactType: "source", stage: "intake" },
    { id: "art_findings", name: "问题清单", artifactType: "findings", stage: "scan" },
    { id: "art_final", name: "定稿", artifactType: "final", stage: "revise" },
  ],
  stages: [
    { stage: "intake", name: "收稿", kind: "human", status: "approved", versionId: "ver_source_1" },
    {
      stage: "scan",
      name: "机审",
      kind: "agent",
      gated: true,
      status: "approved",
      versionId: "ver_findings_1",
    },
    {
      stage: "revise",
      name: "改稿",
      kind: "agent",
      gated: true,
      status: "in_review",
      versionId: "ver_final_1",
    },
  ],
  members: [
    { actor: { kind: "human", id: "shen" }, displayName: "沈审校", roles: ["editor"] },
    { actor: { kind: "human", id: "zhou" }, displayName: "周老师", roles: ["author"] },
    { actor: { kind: "agent", id: "rondo" }, displayName: "Rondo", roles: [] },
  ],
  threads: [thread],
};

export const member = {
  id: "shen",
  displayName: "审校 · 沈审校",
  roles: ["editor"],
  permissions: ["comment", "submit-change", "confirm", "approve"],
};

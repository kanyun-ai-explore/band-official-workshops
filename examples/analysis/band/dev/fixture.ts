/**
 * `band dev` 与验收用的夹具：用演示数据（views/intake/sample-data.ts）走完的一个项目。
 * 收数、拆题已批准，分析报告在复核中，当前成员是复核。
 */
import type { FixtureData } from "@kanyun-ai-infra/band-kernel/fixture";
import { SAMPLE_CSV, SAMPLE_QUESTION } from "../views/intake/sample-data.ts";

const MD = "text/markdown";
const CSV = "text/csv";
const JSON_MIME = "application/json";
const HTML = "text/html";

const FORM = JSON.stringify({ title: "近 12 个月分区域营收变化", question: SAMPLE_QUESTION });

const SCOPE = `# 口径

## 问题
2025-11 至 2026-10，哪个区域、哪个品类的营收（revenue）变化最大？

## 指标
- 月营收：revenue 列按月、区域、品类求和。
- 变化：最近 3 个月均值对比前 9 个月均值。

## 数据概况
144 行，12 个月 × 4 区域 × 3 品类，无缺失。演示数据（虚构）。
`;

const NOTES = "# 取数说明\n\n演示数据（虚构）。来源：上传的 data.csv，144 行，未丢弃任何行。\n";

const REPORT = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>分析报告：近 12 个月分区域营收变化</title>
<style>body{font:15px/1.7 system-ui;max-width:720px;margin:0 auto;padding:24px;color:#1c2330}
.note{color:#646a77}.cards{display:flex;gap:12px}.card{flex:1;padding:12px;border-radius:8px;background:#f2f5f9}
.card b{display:block;font-size:22px}</style></head><body>
<p class="note">演示数据（虚构），不代表真实经营情况。</p>
<h1>华南课程包最近三个月明显下滑，华东教具持续走高</h1>
<h2>结论</h2>
<ol><li>华南课程包最近 3 个月营收比前 9 个月均值低约四成。</li>
<li>华东教具从 2026-05 起上升，增幅居各区域品类之首。</li></ol>
<h2>关键指标</h2>
<div class="cards"><div class="card">华南课程包<b>↓ 约 40%</b></div><div class="card">华东教具<b>↑ 约 35%</b></div></div>
<h2>原因与建议</h2>
<p>数据只能说明下滑发生的时间，原因（竞品、渠道、价格）是推测，建议先核对华南渠道在 2026-08 前后的变化。</p>
<h2>口径与数据</h2><p>口径见「口径」产物；数据快照 144 行，无缺失。</p>
</body></html>`;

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

export const fixture: FixtureData = {
  projectId: "prj_analysis",
  runId: "run_analysis",
  versions: [
    version(
      "ver_source_1",
      "art_source",
      "1",
      "2026-11-05T08:00:00.000Z",
      [
        entry("form.json", "a", bytes(FORM), JSON_MIME),
        entry("data.csv", "b", bytes(SAMPLE_CSV), CSV),
      ],
      { kind: "human", id: "zhou" },
    ),
    version(
      "ver_question_1",
      "art_question",
      "2",
      "2026-11-05T08:10:00.000Z",
      [entry("scope.md", "c", bytes(SCOPE), MD)],
      { kind: "agent", id: "rondo" },
    ),
    version(
      "ver_data_1",
      "art_data",
      "3",
      "2026-11-05T08:20:00.000Z",
      [
        entry("snapshot.csv", "d", bytes(SAMPLE_CSV), CSV),
        entry("notes.md", "e", bytes(NOTES), MD),
      ],
      { kind: "agent", id: "rondo" },
    ),
    version(
      "ver_report_1",
      "art_report",
      "4",
      "2026-11-05T09:00:00.000Z",
      [entry("report.html", "f", bytes(REPORT), HTML)],
      { kind: "agent", id: "rondo" },
    ),
  ],
  files: {
    ver_source_1: { "form.json": FORM, "data.csv": SAMPLE_CSV },
    ver_question_1: { "scope.md": SCOPE },
    ver_data_1: { "snapshot.csv": SAMPLE_CSV, "notes.md": NOTES },
    ver_report_1: { "report.html": REPORT },
  },
  artifacts: [
    { id: "art_source", name: "问题与数据", artifactType: "source", stage: "intake" },
    { id: "art_question", name: "口径", artifactType: "question", stage: "scope" },
    { id: "art_data", name: "数据快照", artifactType: "data", stage: "query" },
    { id: "art_report", name: "分析报告", artifactType: "report", stage: "report" },
  ],
  stages: [
    { stage: "intake", name: "收数", kind: "human", status: "approved", versionId: "ver_source_1" },
    {
      stage: "scope",
      name: "拆题",
      kind: "agent",
      gated: true,
      status: "approved",
      versionId: "ver_question_1",
    },
    { stage: "query", name: "取数", kind: "agent", status: "approved", versionId: "ver_data_1" },
    {
      stage: "report",
      name: "分析",
      kind: "agent",
      gated: true,
      status: "in_review",
      versionId: "ver_report_1",
    },
  ],
  members: [
    { actor: { kind: "human", id: "shen" }, displayName: "沈复核", roles: ["reviewer"] },
    { actor: { kind: "human", id: "zhou" }, displayName: "周分析", roles: ["analyst"] },
    { actor: { kind: "agent", id: "rondo" }, displayName: "Rondo", roles: [] },
  ],
  threads: [],
};

export const member = {
  id: "shen",
  displayName: "复核 · 沈复核",
  roles: ["reviewer"],
  permissions: ["comment", "submit-change", "confirm", "approve"],
};

/**
 * 教具预览的纯逻辑：读 bundle 版本里的清单与场景用例，锚点的 payload 与解析。不碰 DOM，测试直接调。
 *
 * bundle 产物的条目约定（工程阶段产出，见 workshop.yaml `engineering`）：
 * - `manifest.json`：业务教具清单（`id`、`version`、`appName`、`entry`、`coursewarePlacement`）；
 * - `entry` 指的入口脚本（IIFE，导出 `provider`）；
 * - `cases/<id>.json`：场景用例，`initData` + 逐步指令（业务 `配置说明/示例/` 与 e2e 用例的合并形态）。
 */

export interface ToolManifest {
  id: string;
  name: string;
  version: string;
  appName: string;
  entry: string;
  coursewarePlacement?: { width?: string | string[] };
}

export interface CaseStep {
  action: string;
  attrs: Record<string, unknown> | null;
  /** 这一步在课上的意图（老师那句话），只用来显示。 */
  note?: string;
}

export interface ToolCase {
  /** 文件名去掉 `cases/` 与 `.json`，锚点按它认用例。 */
  id: string;
  name: string;
  description: string;
  initData: Record<string, unknown>;
  steps: CaseStep[];
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function parseManifest(text: string): ToolManifest {
  const raw: unknown = JSON.parse(text);
  if (!isRecord(raw)) throw new Error("manifest.json 不是对象");
  for (const k of ["id", "version", "appName", "entry"] as const) {
    if (typeof raw[k] !== "string" || !raw[k]) throw new Error(`manifest.json 缺 ${k}`);
  }
  return {
    id: raw.id as string,
    name: typeof raw.name === "string" ? raw.name : (raw.id as string),
    version: raw.version as string,
    appName: raw.appName as string,
    entry: raw.entry as string,
    ...(isRecord(raw.coursewarePlacement)
      ? { coursewarePlacement: raw.coursewarePlacement as ToolManifest["coursewarePlacement"] }
      : {}),
  };
}

export const CASE_PREFIX = "cases/";

/** 版本条目里的用例文件，按路径排序。 */
export function casePaths(paths: readonly string[]): string[] {
  return paths.filter((p) => p.startsWith(CASE_PREFIX) && p.endsWith(".json")).sort();
}

export function caseIdOf(path: string): string {
  return path.slice(CASE_PREFIX.length, -".json".length);
}

export function parseCase(path: string, text: string): ToolCase {
  const raw: unknown = JSON.parse(text);
  if (!isRecord(raw)) throw new Error(`${path} 不是对象`);
  if (!Array.isArray(raw.steps)) throw new Error(`${path} 缺 steps`);
  const steps = raw.steps.map((s, i): CaseStep => {
    if (!isRecord(s) || typeof s.action !== "string" || !s.action) {
      throw new Error(`${path} 第 ${i + 1} 步缺 action`);
    }
    return {
      action: s.action,
      attrs: isRecord(s.attrs) ? s.attrs : null,
      ...(typeof s.note === "string" ? { note: s.note } : {}),
    };
  });
  const id = caseIdOf(path);
  return {
    id,
    name: typeof raw.name === "string" && raw.name ? raw.name : id,
    description: typeof raw.description === "string" ? raw.description : "",
    initData: isRecord(raw.initData) ? raw.initData : {},
    steps,
  };
}

/** 一步的显示：`mark_intervals(interval_length: 5)`。 */
export function stepText(step: CaseStep): string {
  const attrs = step.attrs
    ? Object.entries(step.attrs)
        .map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
        .join(", ")
    : "";
  return `${step.action}(${attrs})`;
}

// ── 锚点 ──

/** 用例里的一步。`step` 从 0 数。 */
export interface StepPayload {
  caseId: string;
  step: number;
  action: string;
  label: string;
}

/**
 * 教具里的一个元素：在哪个用例、跑到第几步（执行完 `step` 步，0 = 刚渲染）时看到的。
 * 跨版本按 `selector`（优先 `data-tool-id`）认，源码戳只给 Agent 定位，不参与解析。
 */
export interface ElementPayload {
  caseId: string;
  step: number;
  selector: string;
  toolId: string;
  src: string;
  label: string;
}

export function stepPayload(c: ToolCase, step: number): StepPayload {
  const s = c.steps[step];
  return {
    caseId: c.id,
    step,
    action: s?.action ?? "",
    label: `${c.name} · 第 ${step + 1} 步 ${s?.action ?? ""}`.trim(),
  };
}

export function elementPayload(
  c: ToolCase,
  executed: number,
  t: { selector: string; toolId: string; src: string; text: string },
): ElementPayload {
  const what = t.text ? `「${t.text.slice(0, 16)}」` : t.toolId || "元素";
  return {
    caseId: c.id,
    step: executed,
    selector: t.selector,
    toolId: t.toolId,
    src: t.src,
    label: `${c.name} · ${executed === 0 ? "初始" : `第 ${executed} 步后`} · ${what}`,
  };
}

const num = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

/**
 * 在一个版本里解析一步：用例还在、步数没超、那一步的指令名没变（改了指令名算孤儿，不悄悄挪到别的指令上）。
 * `cases` 是该版本的用例（按 id）；读不到用例文件时为 null。
 */
export function resolveStep(
  payload: Record<string, unknown>,
  cases: ReadonlyMap<string, ToolCase>,
): Record<string, unknown> | null {
  const c = typeof payload.caseId === "string" ? cases.get(payload.caseId) : undefined;
  const step = num(payload.step);
  if (!c || step === null || step >= c.steps.length) return null;
  if (c.steps[step]?.action !== payload.action) return null;
  return payload;
}

/** 元素：用例还在、步数没超。元素本身在不在要跑起来才知道，由查看器的 `locate` 报孤儿。 */
export function resolveElement(
  payload: Record<string, unknown>,
  cases: ReadonlyMap<string, ToolCase>,
): Record<string, unknown> | null {
  const c = typeof payload.caseId === "string" ? cases.get(payload.caseId) : undefined;
  const step = num(payload.step);
  if (!c || step === null || step > c.steps.length) return null;
  if (typeof payload.selector !== "string" || !payload.selector) return null;
  return payload;
}

// 教具包里 JSON Schema 表达不了的跨字段规则（重名、引用、条件必填）。
// 与 packages/contracts/src/teaching-tool.ts 的 superRefine / refine 是同一套规则：
// packages/acceptance/src/teaching-tool-pack.test.ts 拿同一批好例坏例核对两边结论一致。

/**
 * 单条指令（连同它的动画）最长多久：自检等 actionResult、等画面播完都用它。
 * 真源是 Band 仓库 @kanyun-ai-infra/band-contracts 的 TEACHING_TOOL_ACTION_LIMIT_MS（viewer-tool 直接引用）；
 * 沙箱里用不了 Band 的包，这里放一份。acceptance 测试核对它与真源一致，并核对 SKILL.md、设计文档 §8 写的数。
 */
export const ACTION_LIMIT_MS = 10_000;

export const PROTOCOL_ERRORS = [
  "UNKNOWN_ACTION",
  "INVALID_ARGS",
  "NOT_READY",
  "INVALID_CONFIG",
  "RUNTIME",
];

const VAR_TYPES = {
  string: (v) => typeof v === "string",
  number: (v) => typeof v === "number" && Number.isFinite(v),
  integer: (v) => Number.isInteger(v),
  boolean: (v) => typeof v === "boolean",
  array: (v) => Array.isArray(v),
  object: (v) => typeof v === "object" && v !== null && !Array.isArray(v),
};

const dupes = (xs) => xs.filter((x, i) => xs.indexOf(x) !== i);
const badPath = (p) =>
  typeof p === "string" && (p.startsWith("/") || p.includes("\\") || p.split("/").includes(".."));

/** manifest 的跨字段规则，返回问题列表（空 = 通过）。 */
export function validateManifestRules(m) {
  const out = [];
  const ids = (m.examples ?? []).map((e) => e.id);
  if (dupes(ids).length) out.push(`场景 id 重复：${dupes(ids).join(", ")}`);
  if (!ids.includes(m.defaultExample)) out.push("defaultExample 不在 examples 里");
  for (const k of ["entry", "configSchema", "actions", "manual"])
    if (badPath(m[k])) out.push(`${k} 路径要相对包根，不以 / 开头、不含 ..`);
  for (const e of m.examples ?? [])
    if (badPath(e.config)) out.push(`示例 ${e.id} 的 config 路径要相对包根`);
  if (m.display && !(m.display.targets ?? []).includes("projector"))
    out.push("display.targets 至少包含 projector");
  return out;
}

/** actions.yaml 的跨字段规则。 */
export function validateActionsRules(a) {
  const out = [];
  const vars = a.state?.variables ?? [];
  const varNames = vars.map((v) => v.name);
  if (dupes(varNames).length) out.push(`状态变量名重复：${dupes(varNames).join(", ")}`);
  for (const v of vars)
    if (VAR_TYPES[v.type] && !VAR_TYPES[v.type](v.initial))
      out.push(`变量 ${v.name} 的 initial 不符合 type ${v.type}`);
  const ins = a.instructions ?? [];
  const names = ins.map((i) => i.name);
  if (dupes(names).length) out.push(`指令名重复：${dupes(names).join(", ")}`);
  for (const i of ins) {
    for (const r of i.reachable ?? [])
      if (!names.includes(r)) out.push(`指令 ${i.name} 的 reachable 里 ${r} 不是本文件的指令`);
    if ((i.preconditions ?? []).length > 0 && (i.errors ?? []).length === 0)
      out.push(`指令 ${i.name} 有前置条件，至少声明一条 errors`);
    for (const e of i.errors ?? [])
      if (PROTOCOL_ERRORS.includes(e.code))
        out.push(`指令 ${i.name} 的错误码 ${e.code} 和协议错误码重名`);
    const ps = (i.params ?? []).map((p) => p.name);
    if (dupes(ps).length) out.push(`指令 ${i.name} 参数名重复`);
    for (const p of i.params ?? []) {
      if (p.type === "enum" && !p.enum)
        out.push(`指令 ${i.name} 参数 ${p.name}：enum 类型要带 enum 列表`);
      if (p.type !== "enum" && p.enum)
        out.push(`指令 ${i.name} 参数 ${p.name}：只有 enum 类型带 enum 列表`);
      if (
        (p.minimum !== undefined || p.maximum !== undefined) &&
        p.type !== "number" &&
        p.type !== "integer"
      )
        out.push(`指令 ${i.name} 参数 ${p.name}：只有 number / integer 带 minimum / maximum`);
      if (p.default !== undefined) {
        const ok =
          p.type === "enum"
            ? (p.enum ?? []).includes(p.default)
            : p.type === "json" || (VAR_TYPES[p.type] ?? (() => true))(p.default);
        if (!ok) out.push(`指令 ${i.name} 参数 ${p.name}：default 不符合类型`);
      }
    }
  }
  return out;
}

export const CONFIG_SCHEMA_KEYWORDS = [
  "$schema",
  "type",
  "properties",
  "required",
  "items",
  "enum",
  "const",
  "minimum",
  "maximum",
  "minLength",
  "maxLength",
  "minItems",
  "maxItems",
  "additionalProperties",
  "title",
  "description",
  "default",
];

/** config.schema.json 里不允许的关键字（递归 properties / items / additionalProperties）。 */
export function configSchemaIssues(schema, at = "") {
  if (typeof schema !== "object" || schema === null || Array.isArray(schema))
    return [`${at || "/"} 不是对象`];
  const out = [];
  for (const [k, v] of Object.entries(schema)) {
    if (!CONFIG_SCHEMA_KEYWORDS.includes(k)) out.push(`${at}/${k} 不在允许的关键字里`);
    else if (k === "properties" && typeof v === "object" && v !== null)
      for (const [p, sub] of Object.entries(v))
        out.push(...configSchemaIssues(sub, `${at}/properties/${p}`));
    else if (k === "items") out.push(...configSchemaIssues(v, `${at}/items`));
    else if (k === "additionalProperties" && typeof v === "object")
      out.push(...configSchemaIssues(v, `${at}/additionalProperties`));
  }
  return out;
}

// ---- 画面检查：文字对比度 ----
// 算法与 Band 仓库 scripts/check-contrast.mjs 的 ratio 一致（WCAG 2.x 相对亮度），单测核对；skill 单独下发进沙箱，所以复制一份。

/** 解析 getComputedStyle 给的 rgb()/rgba()，返回 [r, g, b, a]；别的写法返回 null（不判）。 */
export function parseRgb(value) {
  const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(
    String(value).trim(),
  );
  if (!m) return null;
  const a =
    m[4] === undefined ? 1 : m[4].endsWith("%") ? Number.parseFloat(m[4]) / 100 : Number(m[4]);
  return [Number(m[1]), Number(m[2]), Number(m[3]), a];
}

function luminance([r, g, b]) {
  const lin = (v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function over(top, under, alpha) {
  return [0, 1, 2].map((i) => top[i] * alpha + under[i] * (1 - alpha));
}

/**
 * 一段文字实际看到的对比度。`fg` 字色，`bgs` 从文字自己往外到根的各层背景色（都是 computed style 原值），
 * `opacity` 文字和祖先 opacity 的乘积。最外层底按白色算。解析不了的颜色返回 null。
 */
export function textContrast({ fg, bgs, opacity }) {
  const f = parseRgb(fg);
  if (!f) return null;
  let bg = [255, 255, 255];
  for (const raw of [...bgs].reverse()) {
    const c = parseRgb(raw);
    if (!c) return null;
    if (c[3] > 0) bg = over(c, bg, c[3]);
  }
  return contrastRatio(over(f, bg, f[3] * opacity), bg);
}

/** 文字对比度门槛：大字（≥ 24px，或粗体 ≥ 18.66px）3:1，其余 4.5:1。 */
export function contrastFloor({ size, bold }) {
  return size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
}

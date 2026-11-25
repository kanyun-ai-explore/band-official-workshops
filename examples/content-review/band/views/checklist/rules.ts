/**
 * 审校规则（纯函数）：所有变体共用一套扫描与通用规则，每个变体自己的规则与必备部分在 variants/ 下一个文件。
 * 加变体：在 variants/ 新建一个文件、登记到下面的 DEFS，再在建项目表单的 variant 枚举里加一项；不进平台。
 */
import { exam } from "./variants/exam.ts";
import { lessonPlan } from "./variants/lesson-plan.ts";
import { manual } from "./variants/manual.ts";
import { reader } from "./variants/reader.ts";
import type { Category, Rule, VariantDef } from "./variants/types.ts";

export type { Category } from "./variants/types.ts";
export type Variant = "lesson-plan" | "manual" | "reader" | "exam";

const DEFS: Record<Variant, VariantDef> = {
  "lesson-plan": lessonPlan,
  manual,
  reader,
  exam,
};

export const VARIANTS = Object.keys(DEFS) as Variant[];

export const VARIANT_TITLE = Object.fromEntries(VARIANTS.map((v) => [v, DEFS[v].title])) as Record<
  Variant,
  string
>;

export const CATEGORY_TITLE: Record<Category, string> = {
  typo: "错别字",
  wording: "口径",
  fact: "事实（待核实）",
  missing: "缺失项",
};

export const isVariant = (v: unknown): v is Variant => VARIANTS.some((x) => x === v);

const TYPO: Rule[] = [
  { category: "typo", pattern: /按装|安转/g, note: "应为「安装」" },
  { category: "typo", pattern: /帐号|帐户|帐单/g, note: "应为「账」" },
  { category: "typo", pattern: /做为/g, note: "应为「作为」" },
  { category: "typo", pattern: /部份/g, note: "应为「部分」" },
  { category: "typo", pattern: /以经|已径/g, note: "应为「已经」" },
  { category: "typo", pattern: /即然/g, note: "应为「既然」" },
  { category: "typo", pattern: /在次/g, note: "应为「再次」" },
  { category: "typo", pattern: /(的的|了了|是是)/g, note: "叠字，疑似多打" },
  { category: "typo", pattern: /([，。！？；：])\1+/g, note: "标点重复" },
];

const ABSOLUTE: Rule = {
  category: "wording",
  pattern: /最[高低好佳优大强新]|第一(?![步章节课条个次项点轮])|唯一|100%|绝对/g,
  note: "绝对化用语，要有依据，否则改成有限定的说法",
};

const FACTS: Rule[] = [
  {
    category: "fact",
    pattern: /研究表明|研究发现|数据显示|据统计|专家(?:认为|指出)|调查显示/g,
    note: "没有给出处，补上出处或删去",
  },
  { category: "fact", pattern: /(?:1[0-9]|20)\d{2}\s*年/g, note: "年份，核对时间是否准确" },
];

const PERCENT: Rule = {
  category: "fact",
  pattern: /\d+(?:\.\d+)?\s*(?:%|％)/g,
  note: "百分数，核对来源与口径",
};

// 放在最后：scan 按区间重叠去重，长句不能先占住里面的事实命中。
// 只数汉字、字母、数字的连续段：标点、空白、连字符、斜杠都断开，英文型号、URL、命令行不算长句。
const LONG_SENTENCE: Rule = {
  category: "wording",
  pattern: /[\u4e00-\u9fffA-Za-z0-9]{41,}/g,
  note: "一句话太长（超过 40 字不带标点），拆成短句",
};

/** 先后顺序就是去重的优先级：同一处只留排在前面的那条。 */
function rulesFor(variant: Variant | null): readonly Rule[] {
  const def = variant === null ? null : DEFS[variant];
  return [
    ...TYPO,
    ...(def === null || def.absoluteWording ? [ABSOLUTE] : []),
    ...(def?.wording ?? []),
    ...FACTS,
    ...(def?.facts ?? []),
    PERCENT,
    ...(def?.longSentence ? [LONG_SENTENCE] : []),
  ];
}

export interface Hit {
  category: Category;
  /** 源文件里的区间 `[start, end)`；缺失项没有位置。 */
  start: number;
  end: number;
  quote: string;
  note: string;
}

/** 扫一份稿子，命中按位置排；同一处被多条规则命中只留第一条；缺失项排在最后。 */
export function scan(text: string, variant: Variant | null): Hit[] {
  const found: Hit[] = [];
  for (const r of rulesFor(variant)) {
    for (const m of text.matchAll(r.pattern)) {
      const start = m.index;
      const end = start + m[0].length;
      if (found.some((h) => h.start < end && start < h.end)) continue;
      found.push({ category: r.category, start, end, quote: m[0], note: r.note });
    }
  }
  found.sort((a, b) => a.start - b.start);
  if (variant !== null) {
    for (const req of DEFS[variant].required) {
      if (!req.pattern.test(text)) {
        found.push({
          category: "missing",
          start: 0,
          end: 0,
          quote: req.name,
          note: `没找到「${req.name}」：${req.hint}`,
        });
      }
    }
  }
  return found;
}

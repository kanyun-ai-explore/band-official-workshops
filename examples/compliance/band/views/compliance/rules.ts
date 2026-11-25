/**
 * 合规规则（纯函数）：按广告法常见三类问题扫文本，每个命中带块内区间和给法务看的说明。
 * 规则是这个工坊自己的，换工坊改这里，不进平台。
 */
export type Category = "absolute" | "promise" | "price";

export const CATEGORY_TITLE: Record<Category, string> = {
  absolute: "极限词",
  promise: "效果承诺",
  price: "价格标注",
};

interface Rule {
  category: Category;
  pattern: RegExp;
  note: string;
}

const RULES: Rule[] = [
  {
    category: "absolute",
    pattern: /最[高低好佳优大强新]|第一|顶级|国家级|唯一|首选|极致|绝对|100%/g,
    note: "广告法第九条禁用绝对化用语",
  },
  {
    category: "promise",
    pattern: /保证|根治|包过|立竿见影|无效退款|零风险|永不/g,
    note: "不得承诺效果或保证收益",
  },
  {
    category: "price",
    pattern: /原价\s*[:：]?\s*[¥￥]?\d+(?:\.\d+)?(?:\s*元)?/g,
    note: "标原价须有前七日内的成交价作依据",
  },
  {
    category: "price",
    pattern: /[¥￥]\d+(?:\.\d+)?\s*起/g,
    note: "「起」价须写明适用的规格或条件",
  },
];

export interface Hit {
  category: Category;
  blockId: string;
  start: number;
  end: number;
  quote: string;
  note: string;
}

/** 扫一组块，命中按块顺序、块内位置排；同一处被多条规则命中只留第一条。 */
export function scan(blocks: readonly { id: string; text: string }[]): Hit[] {
  const hits: Hit[] = [];
  for (const b of blocks) {
    const inBlock: Hit[] = [];
    for (const r of RULES) {
      for (const m of b.text.matchAll(r.pattern)) {
        const start = m.index;
        const end = start + m[0].length;
        if (inBlock.some((h) => h.start < end && start < h.end)) continue;
        inBlock.push({
          category: r.category,
          blockId: b.id,
          start,
          end,
          quote: m[0],
          note: r.note,
        });
      }
    }
    hits.push(...inBlock.sort((x, y) => x.start - y.start));
  }
  return hits;
}

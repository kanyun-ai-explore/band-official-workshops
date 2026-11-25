export type Category = "typo" | "wording" | "fact" | "missing";

export interface Rule {
  category: Exclude<Category, "missing">;
  pattern: RegExp;
  note: string;
}

export interface Required {
  name: string;
  pattern: RegExp;
  hint: string;
}

/** 一个变体的全部差异：标题、变体自己的规则、必备部分。通用规则在 rules.ts，不在这里重复。 */
export interface VariantDef {
  title: string;
  /** 通用的绝对化用语规则是否适用；试卷里「最大值」「第一问」是正常用词，关掉。 */
  absoluteWording: boolean;
  /** 排在通用事实规则之前，口径类。 */
  wording: readonly Rule[];
  /** 排在通用事实规则之后，这个变体才有的事实类。 */
  facts: readonly Rule[];
  /** 是否报「一句话太长」。 */
  longSentence: boolean;
  required: readonly Required[];
}

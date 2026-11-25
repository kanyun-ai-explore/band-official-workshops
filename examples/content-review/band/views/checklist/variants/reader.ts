import type { VariantDef } from "./types.ts";

export const reader: VariantDef = {
  title: "小读物",
  absoluteWording: true,
  wording: [
    {
      category: "wording",
      pattern: /必须要|应该要|一定得|你们要|不许|不准/g,
      note: "读物对孩子的口吻，避免命令式、说教式",
    },
  ],
  facts: [],
  longSentence: true,
  required: [
    {
      name: "适读年龄",
      pattern: /适读|适合.{0,6}岁|\d+\s*[–-]\s*\d+\s*岁/,
      hint: "写在开头，如「适合 6–8 岁」",
    },
    {
      name: "阅读问题",
      pattern: /想一想|读后|思考/,
      hint: "结尾留几个引导孩子思考的问题",
    },
  ],
};

import type { VariantDef } from "./types.ts";

export const manual: VariantDef = {
  title: "说明书",
  absoluteWording: true,
  wording: [
    {
      category: "wording",
      pattern: /大概|大约|差不多|适当|适量|一会儿|稍等片刻|较[高低长短大小]/g,
      note: "说明书里的步骤和参数要给确切数值或条件",
    },
    {
      category: "wording",
      pattern: /千万|务必|切记/g,
      note: "警告统一用「警告」「注意」开头，写清后果，不靠语气词",
    },
  ],
  facts: [
    {
      category: "fact",
      pattern: /\d+(?:\.\d+)?\s*(?:V|W|A|Hz|mm|cm|kg|g|ml|mL|L|℃|°C|分钟|小时)(?![a-zA-Z])/g,
      note: "数值与单位，核对是否与型号、规格或课时安排一致",
    },
  ],
  longSentence: true,
  required: [
    { name: "产品简介", pattern: /产品简介|产品介绍|概述/, hint: "型号、用途、包装清单" },
    { name: "安全注意事项", pattern: /安全|注意事项|警告/, hint: "放在使用步骤之前" },
    {
      name: "使用步骤",
      pattern: /使用方法|使用步骤|操作步骤|安装步骤/,
      hint: "一步一个动作，带编号",
    },
    { name: "故障排除", pattern: /故障|常见问题|排除/, hint: "现象、原因、处理办法" },
    { name: "售后", pattern: /售后|保修|联系方式|服务热线/, hint: "保修期限与联系方式" },
  ],
};

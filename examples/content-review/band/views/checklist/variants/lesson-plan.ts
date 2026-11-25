import type { VariantDef } from "./types.ts";

export const lessonPlan: VariantDef = {
  title: "教案",
  absoluteWording: true,
  wording: [
    {
      category: "wording",
      pattern: /使学生(?:理解|明白|掌握|了解)|让学生(?:理解|明白|掌握|了解)/g,
      note: "教学目标要写成学生能做到、能观察到的行为（例如「能说出」「能画出」）",
    },
  ],
  facts: [
    {
      category: "fact",
      pattern: /\d+(?:\.\d+)?\s*(?:V|W|A|Hz|mm|cm|kg|g|ml|mL|L|℃|°C|分钟|小时)(?![a-zA-Z])/g,
      note: "数值与单位，核对是否与型号、规格或课时安排一致",
    },
  ],
  longSentence: false,
  required: [
    { name: "教学目标", pattern: /教学目标|学习目标/, hint: "写在开头，说明学生学完能做到什么" },
    { name: "教学重难点", pattern: /重点|难点/, hint: "写明重点和难点各是什么" },
    { name: "教学过程", pattern: /教学过程|教学环节|教学步骤/, hint: "按环节写，带时间安排" },
    { name: "作业", pattern: /作业|课后练习|巩固/, hint: "课后巩固与作业布置" },
  ],
};

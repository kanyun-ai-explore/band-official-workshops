import type { VariantDef } from "./types.ts";

export const exam: VariantDef = {
  title: "试卷教研",
  absoluteWording: false,
  wording: [
    {
      category: "wording",
      pattern: /以上(?:都|全)(?:对|不对|正确|错误)|(?:都|全)不对|(?:都|全)正确/g,
      note: "「以上都对 / 都不对」类选项区分度低，换成互斥的具体选项",
    },
    {
      category: "wording",
      pattern: /显然|不难看出|易知|容易看出|很容易/g,
      note: "解析不写「显然」，把推理步骤写出来，学生才看得懂",
    },
    {
      category: "wording",
      pattern: /大概|大约|差不多|适当|左右/g,
      note: "题干条件和数据要确切，不留估算空间，除非题目考的就是估算",
    },
    {
      category: "wording",
      pattern: /下列[^，。？\n]{0,8}不(?:正确|对|是|属于)/g,
      note: "否定式题干要把「不」加着重号或加粗，并核对选项里只有一个符合",
    },
  ],
  facts: [
    {
      category: "fact",
      pattern: /\d+(?:\.\d+)?\s*(?:V|W|A|Hz|mm|cm|kg|g|ml|mL|L|℃|°C|分钟|小时)(?![a-zA-Z])/g,
      note: "数值与单位，核对是否与题干条件、答案一致",
    },
    {
      category: "fact",
      pattern: /[（(]\s*\d+(?:\.\d+)?\s*分\s*[）)]|\d+\s*分(?=[，。；）)\s]|$)/g,
      note: "分值，核对各题分值相加是否等于满分",
    },
  ],
  longSentence: false,
  required: [
    {
      name: "试卷说明",
      pattern: /满分|考试时间|答题时间|考试时长|时间[:：]?\s*\d+\s*分钟/,
      hint: "写在开头：满分、考试时长、适用年级",
    },
    { name: "参考答案", pattern: /参考答案|标准答案|答案/, hint: "每道题都要有答案" },
    {
      name: "评分标准",
      pattern: /评分标准|评分细则|得分点|赋分/,
      hint: "主观题写清每个得分点各几分",
    },
  ],
};

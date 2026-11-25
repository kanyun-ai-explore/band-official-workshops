# 文档写作

> 写需求 → 文稿 → 主管批准即定稿。

<table>
  <tr><td><b>适合</b></td><td>报告、方案、通知这类需要一位负责人拍板的文稿</td></tr>
  <tr><td><b>阶段</b></td><td>写需求（填表）→ 文稿（Agent），主管批准文稿</td></tr>
  <tr><td><b>角色</b></td><td>作者、主管</td></tr>
  <tr><td><b>产物</b></td><td>需求表；文稿（Markdown，文本查看器，可导出 PDF、Word）</td></tr>
  <tr><td><b>需要的连接</b></td><td>无。建项目的人要先在 Band 里配好自己的模型</td></tr>
</table>

## 它解决什么

要写一份报告、方案或通知，又需要主管点头才能发出去。作者填一张需求表（类型、标题、读者、要点），Agent 写出文稿；主管在原文上选中文字提意见，交给 Agent 改成新版本再批。主管批准的那一版就是定稿，不再设单独的定稿阶段。

## 流程

```text
写需求 ──▶ 文稿 ──▶ 主管批准 = 定稿
 (表单)    (Agent)
              ▲          │
              └─ 评论、交给 Agent 改 ┘
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 写需求 | 作者 | 需求表（`form.json`） | 提交 |
| 文稿 | Agent | 文稿 | 主管批准 |

一条链最多三个回合：写第一版一回合，按意见修改最多再两回合（上限写在 [`band/agent/instructions.md`](band/agent/instructions.md)）。

## 用起来

1. 在 Band 的工坊目录里选「文档写作」，建一个项目，填需求表。
2. 等 Agent 交出文稿，在文稿上选中文字提意见。
3. 把意见交给 Agent，得到新版本；满意了主管批准，这一版就是定稿，可以导出 PDF 或 Word。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band dev examples/doc-writing
band check examples/doc-writing
```

`band dev` 用 [`band/dev/fixture.ts`](band/dev/fixture.ts) 里的假项目起本地调试；地址栏加 `?role=manager` 换成主管看。

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 单一批准点：批准的那一版就是定稿 | [`band/workshop.yaml`](band/workshop.yaml) 的 `draft` 阶段与 `gate` |
| 建项目表单怎么定义 | [`band/params/brief.schema.json`](band/params/brief.schema.json) |
| 需求不全时怎么写、怎么在回执里列假设 | [`band/agent/instructions.md`](band/agent/instructions.md) |
| 阶段说明怎么写 | [`band/agent/stages/draft.md`](band/agent/stages/draft.md) |
| 让 Agent 回答「这个工坊怎么用」 | [`band/agent/skills/doc-writing-guide`](band/agent/skills/doc-writing-guide) |
| 本地调试夹具 | [`band/dev/`](band/dev) |

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的 `id`、`name`、阶段与角色。
3. 改 `band/agent/` 里的说明，和 `band/params/` 里的需求表。
4. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

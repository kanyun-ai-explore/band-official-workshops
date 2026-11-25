# 内容审校

> 审一份已有的稿子：机审出问题清单，审校批准后改稿。一套阶段，四个变体。

<table>
  <tr><td><b>适合</b></td><td>教案、说明书、小读物、试卷教研这类已经写好、要过一遍错别字与口径的稿子</td></tr>
  <tr><td><b>阶段</b></td><td>收稿（人交稿）→ 机审（Agent）→ 改稿（Agent），后两步审校批准</td></tr>
  <tr><td><b>角色</b></td><td>作者、审校</td></tr>
  <tr><td><b>产物</b></td><td>原稿；问题清单；定稿（文本查看器，定稿可导出 PDF）</td></tr>
  <tr><td><b>需要的连接</b></td><td>无。建项目的人要先在 Band 里配好自己的模型</td></tr>
</table>

## 它解决什么

稿子已经有了，要的是有人逐字过一遍：错别字、前后口径、事实、缺了什么。作者建项目时选稿子类型、交稿，Agent 机审出一份问题清单；审校在清单上批准或提意见，Agent 再对着原稿和清单改稿。意见落在原文那几个字上，改了几版都能对比。

四个变体（教案、说明书、小读物、试卷教研）共用一套阶段，只换清单规则和提示词。

## 流程

```text
收稿 ──▶ 机审 ──▶ 改稿
(作者交稿) (Agent)   (Agent)
            │          │
         审校批准    审校批准
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 收稿 | 作者 | 原稿（`form.json` 加 `manuscript.md`） | 交了一版含稿子的 |
| 机审 | Agent | 问题清单 | 审校批准 |
| 改稿 | Agent | 定稿 | 审校批准 |

建项目的表单只记稿子类型与稿名，交了稿子机审才开工。原稿换了，机审自动重跑。一条链最多三个回合（上限写在 [`band/agent/instructions.md`](band/agent/instructions.md)）。

## 用起来

1. 在 Band 的工坊目录里选「内容审校」，建项目时选稿子类型、写稿名。
2. 在主区的「交稿」面板粘贴稿子或选文件，交上去。
3. 右栏「审校清单」即时扫原文，点一项就在原文那几个字上开一条意见。
4. Agent 交出问题清单后审校批准；再等 Agent 改稿，审校看过定稿批准即完成。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band dev examples/content-review
band check examples/content-review
```

[`band/dev/samples.ts`](band/dev/samples.ts) 给每个变体备了一份虚构稿。

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 「交了含某个文件的版本才算做完」（`done`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `intake` 阶段 |
| 工坊自带一个插件、两个面板，外加一个阶段界面 | [`band/views/checklist/plugin.yaml`](band/views/checklist/plugin.yaml) |
| 一个模板复用成多个变体：规则一个变体一个文件 | [`band/views/checklist/variants/`](band/views/checklist/variants) |
| 一个模板复用成多个变体：提示词一个变体一份 | [`band/agent/skills/content-review-variants`](band/agent/skills/content-review-variants) |
| 给 Agent 写分层说明（总说明、阶段说明、skill） | [`band/agent/`](band/agent) |
| 让 Agent 回答「这个工坊怎么用」 | [`band/agent/skills/content-review-guide`](band/agent/skills/content-review-guide) |

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的 `id`、`name`、阶段与角色。
3. 加变体：在 `band/views/checklist/variants/` 加一份规则、在 `content-review-variants` 加一份提示词，在 [`band/views/checklist/rules.ts`](band/views/checklist/rules.ts) 和 [`band/params/intake.schema.json`](band/params/intake.schema.json) 里登记，不用复制整个工坊。
4. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

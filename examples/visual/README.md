# 视觉稿

> 一句话需求出三版 PPT、海报或信息图，挑一版，按意见改，再导出。

<table>
  <tr><td><b>适合</b></td><td>要一份 PPT、海报或信息图，想先看几个方向再定</td></tr>
  <tr><td><b>阶段</b></td><td>写需求（填表）→ 出三版（挑一版）→ 定稿 → 导出，主理批两道</td></tr>
  <tr><td><b>角色</b></td><td>设计、编辑、主理</td></tr>
  <tr><td><b>产物</b></td><td>设计需求（文本）；视觉稿（网页查看器，可导出 PNG、PDF）；交付包（PPT 出 PPTX 加 PDF，海报与信息图出 PNG 加 PDF）</td></tr>
  <tr><td><b>需要的连接</b></td><td>无。导出要 Agent 的运行环境里有 Chromium、中文字体和 python-pptx（工坊声明了 <code>band-export</code> 环境与 <code>@kanyun-ai-infra/agent-band-export</code> 插件）</td></tr>
</table>

## 它解决什么

做视觉稿最费时间的是来回改方向。这里先填一张需求表（成品类型、标题、给谁看、必须出现的信息），Agent 一次出三版：内容一样，只换版式和配色。主理挑一版，在稿子的元素上提意见，Agent 按意见改成定稿，最后导出成能直接用的文件。

## 流程

```text
写需求 ──▶ 出三版 ──▶ 定稿 ──▶ 导出
 (表单)     (Agent ×3)  (Agent)   (Agent)
              │           │
          主理挑一版    主理批准
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 写需求 | 建项目的人 | 设计需求（`form.json`） | 提交 |
| 出三版 | Agent | 三版视觉稿 | 主理挑一版并批准 |
| 定稿 | Agent | 视觉稿 | 主理批准 |
| 导出 | Agent | 交付包 | 交付即完成 |

## 用起来

1. 在 Band 的工坊目录里选「视觉稿」，建项目，填需求表。
2. 三版出来后并排看，主理挑一版。
3. 在稿子上点元素或拖框提意见，交给 Agent 改；满意了主理批准。
4. 导出完成后在产物页下载交付包。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band dev examples/visual
band check examples/visual
```

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 一个阶段并行出多版、人挑一版（`pick` + `fanOut`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `draft` 阶段 |
| 给 Agent 装插件、指定运行环境 | [`band/workshop.yaml`](band/workshop.yaml) 的 `agents.rondo` |
| 三种成品的版式模板 | [`band/agent/skills/visual-layouts/templates/`](band/agent/skills/visual-layouts/templates) |
| 导出阶段怎么写 | [`band/agent/stages/pack.md`](band/agent/stages/pack.md) |
| 让 Agent 回答「这个工坊怎么用」 | [`band/agent/skills/visual-guide`](band/agent/skills/visual-guide) |

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的 `id`、`name`、阶段与角色。
3. 换 `visual-layouts/templates/` 里的模板，改成你们的版式和配色。
4. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

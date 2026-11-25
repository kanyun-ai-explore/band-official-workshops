# 教具

> 一句需求做一个课堂教具，附上课用的使用说明，每一步老师批准。

<table>
  <tr><td><b>适合</b></td><td>老师想要一个能投屏演示、或让学生在平板上自己点的互动教具</td></tr>
  <tr><td><b>阶段</b></td><td>教学设计 → 制作 → 使用说明，三步都是 Agent 做、老师批准</td></tr>
  <tr><td><b>角色</b></td><td>老师、评审</td></tr>
  <tr><td><b>产物</b></td><td>教学设计（文本）；教具包（教具查看器）；使用说明（文本）</td></tr>
  <tr><td><b>需要的连接</b></td><td>无。建项目的人要先在 Band 里配好自己的模型</td></tr>
</table>

## 它解决什么

老师有一个想讲清楚的知识点，比如「三年级分数的意义：拖动把一块饼平均分成几份」。写下这一句，Agent 先出教学设计，再做一个能换题、能被 AI 老师按指令驱动的教具包，最后写一份给上课老师看的使用说明。每一步老师看过、批准了才进下一步。

## 流程

```text
一句需求 ──▶ 教学设计 ──▶ 制作 ──▶ 使用说明
              (Agent)    (Agent)   (Agent)
                 │          │          │
              老师批准    老师批准    老师批准
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 教学设计 | Agent | `教学设计.md` | 老师批准 |
| 制作 | Agent | 教具包（`manifest.json`、`index.html`、配置 schema、示例场景、`actions.yaml`、使用手册） | 老师批准 |
| 使用说明 | Agent | `使用说明.md` | 老师批准 |

制作最久，交付前 Agent 会在无头浏览器里把教具包自检一遍（运行环境要有 Chromium 与中文字体）。

## 用起来

1. 在 Band 的工坊目录里选「教具」，建项目时写一句需求。
2. 在教学设计上选中文字提意见，满意了批准。
3. 教具包在教具查看器里打开：可以直接体验，也可以换示例、按指令驱动调试；意见可以挂在画面元素或某条指令上。
4. 批准教具包后，Agent 写使用说明，老师再批一次就完成。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band check examples/teaching-tool
```

这个工坊没有 `band dev` 用的 `fixture.ts`。[`band/dev/sample-pack/`](band/dev/sample-pack) 是一份样例教具包（勾股数），可以直接看教具包长什么样；它的 `index.html` 由 [`band/dev/sample-src/build.mjs`](band/dev/sample-src/build.mjs) 拼出来。

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 三个 Agent 阶段各一道批准、阶段间怎么接 | [`band/workshop.yaml`](band/workshop.yaml) |
| 给 Agent 指定专用运行环境 | [`band/workshop.yaml`](band/workshop.yaml) 的 `agents.rondo.environment` |
| 一种产物格式的完整约定（格式、宿主协议、模板） | [`band/agent/skills/teaching-tool-pack`](band/agent/skills/teaching-tool-pack) |
| 交付前让 Agent 跑自检脚本 | [`band/agent/skills/teaching-tool-pack/scripts/check.mjs`](band/agent/skills/teaching-tool-pack/scripts/check.mjs) |
| 阶段说明怎么分开写 | [`band/agent/stages/`](band/agent/stages) |

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的 `id`、`name`、阶段与角色。
3. 改 `band/agent/` 里的说明；换一种产物格式时，照 `teaching-tool-pack` 的样子写一份自己的 skill 和自检脚本。
4. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

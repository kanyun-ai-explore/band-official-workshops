# 数据分析

> 上传一份数据，拆题定口径、取数，出一页图文的分析报告。

<table>
  <tr><td><b>适合</b></td><td>手上有一份业务数据（csv），想回答一个具体问题，比如「哪类商品在下滑」</td></tr>
  <tr><td><b>阶段</b></td><td>收数（人交数据）→ 拆题 → 取数 → 分析（都是 Agent），口径与报告各由复核批一次</td></tr>
  <tr><td><b>角色</b></td><td>分析、复核</td></tr>
  <tr><td><b>产物</b></td><td>问题与数据；口径；数据快照（文本）；分析报告（网页查看器，可导出 PDF、PNG）</td></tr>
  <tr><td><b>需要的连接</b></td><td>无，上传数据即可。建项目的人要先在 Band 里配好自己的模型</td></tr>
</table>

## 它解决什么

分析做到一半才发现口径没对齐，是最常见的返工。这个工坊把「先定口径」拆成单独一步：建项目时写主题和问题、交一份数据（或用演示数据），Agent 先拆题写出口径，复核批准后才取数、出报告。报告是一页图文，意见落在报告的文字上。

## 流程

```text
收数 ──▶ 拆题 ──▶ 取数 ──▶ 分析
(交数据)  (Agent)   (Agent)   (Agent)
           │                   │
        复核批准             复核批准
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 收数 | 分析 | 问题与数据（`form.json` 加 `data.csv`） | 交了一版含 `data.csv` 的 |
| 拆题 | Agent | 口径 | 复核批准 |
| 取数 | Agent | 数据快照 | 交付即进入下一步 |
| 分析 | Agent | 分析报告（`report.html`） | 复核批准 |

## 用起来

1. 在 Band 的工坊目录里选「数据分析」，建项目时写分析主题和想回答的问题。
2. 在主区的「交数据」面板上传一份 csv，或点「用演示数据」。
3. Agent 交出口径，复核在原文上提意见或批准。
4. Agent 取数、出报告；复核看过报告批准即完成。要换一份数据，点流程里的「收数」重新交。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band dev examples/analysis
band check examples/analysis
```

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 让建项目时先填一张表 | [`band/params/intake.schema.json`](band/params/intake.schema.json) |
| 交数据的面板，同时当收数阶段的主区界面 | [`band/views/intake/plugin.yaml`](band/views/intake/plugin.yaml) |
| 演示数据放哪 | [`band/views/intake/sample-data.ts`](band/views/intake/sample-data.ts) |
| 先定口径、再干活的两道复核 | [`band/workshop.yaml`](band/workshop.yaml) |
| 给 Agent 一个出报告用的脚本工具 | [`band/agent/skills/analysis-report-kit`](band/agent/skills/analysis-report-kit) |
| 阶段说明怎么写 | [`band/agent/stages/`](band/agent/stages) |

连接器是可选增强：部署里登记了数据平台的连接器后，可以在 `workshop.yaml` 里加 `connectors:`，提示词已经写好「有连接器工具就用，没有就用上传的数据」。没登记就声明，`band check` 会报错。

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的 `id`、`name`、阶段与角色。
3. 改 `band/agent/` 里的说明，换成你自己的演示数据。
4. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

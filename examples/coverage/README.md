# 内容发布

> 填需求表建项目，从起草、评审到定稿导入与外部检查。

<table>
  <tr><td><b>适合</b></td><td>写工坊时参考：建项目表单、外部产物、意见由提出人确认、带截止时间的外部检查</td></tr>
  <tr><td><b>阶段</b></td><td>需求（填表）→ 起草（Agent）→ 评审（人）→ 定稿（人，外部导入）→ 外部检查</td></tr>
  <tr><td><b>角色</b></td><td>作者、评审</td></tr>
  <tr><td><b>产物</b></td><td>需求；草稿（文本）；定稿（外部产物，用外部文档查看器）</td></tr>
  <tr><td><b>需要的连接</b></td><td>定稿的外部文档来源；外部检查要部署里有 <code>ci</code> 执行连接器，没有时这一步会到期失败</td></tr>
</table>

## 它是什么

一份**功能覆盖示例**：一个工坊里备齐几种联调时常用的形状，方便对照着写自己的工坊。它不连任何真实外部系统，也没有目标仓库。

## 流程

```text
需求 ──▶ 起草 ──▶ 评审 ──▶ 定稿 ──▶ 外部检查
(表单)   (Agent)   (评审批)  (外部导入)  (外部执行，10 分钟截止)
           ▲                              │
           └──────── 检查不过，意见开到草稿上 ┘
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 需求 | 作者 | 需求（`form.json`：文档主题、读者范围） | 提交 |
| 起草 | Agent | 草稿 | 草稿上的意见由提出人确认 |
| 评审 | 评审 | 草稿上的意见 | 评审批准 |
| 定稿 | 人 | 定稿（外部文档的快照经版本导入进来） | 导入一版 |
| 外部检查 | 外部执行 | 检查结果 | 回调通过；到期转失败，可手动重试 |

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band check examples/coverage
```

这个工坊没有 `band/dev/` 夹具，`band dev` 不跑它。

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 建项目表单（第一个没有依赖的人工阶段） | [`band/workshop.yaml`](band/workshop.yaml) 的 `intake`、[`band/params/brief.schema.json`](band/params/brief.schema.json) |
| 外部产物：真源在外部，经版本导入快照进来 | [`band/workshop.yaml`](band/workshop.yaml) 的 `doc` 产物与 `final` 阶段 |
| 意见处理后由提出人确认（`confirmBy: author`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `draft` 阶段 |
| 外部检查：截止时间、失败时把意见开回上游（`timeout`、`onFailure`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `audit` 阶段 |
| 最短的 Agent 说明 | [`band/agent/instructions.md`](band/agent/instructions.md) |

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

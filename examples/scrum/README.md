# 每周 scrum

> 一个团队一个项目，每周出一版进度地图，平时在图上点选纠正，会前交给 Agent，会上逐条确认。

<table>
  <tr><td><b>适合</b></td><td>一个团队每周开一次进度会，想让进度图、汇报口径和会议纪要都有人负责、能追溯</td></tr>
  <tr><td><b>阶段</b></td><td>建团队（填表）→ 目标与 todo → 进度地图 → 汇报结论 → 本周纪要（后四步 Agent 做），负责人批目标与汇报</td></tr>
  <tr><td><b>角色</b></td><td>负责人、成员</td></tr>
  <tr><td><b>产物</b></td><td>团队与周期；目标与 todo；进度地图（网页查看器）；汇报结论；本周纪要（文本）</td></tr>
  <tr><td><b>需要的连接</b></td><td>无。建项目的人要先在 Band 里配好自己的模型</td></tr>
</table>

## 它解决什么

周会的进度图常常是谁记得谁补，错了没人改，上周的议题这周就忘了。这个工坊让一个团队只用一个项目、一条一直在用的流程：每周在同一个项目里出进度地图的新一版，成员平时直接在图上的卡片和 todo 上点选纠正，负责人会前把这些意见一起交给 Agent，会上大家对着新一版确认。汇报结论和本周纪要跟着新一版自动重出，拖了几周没关的意见会带进纪要。

## 流程

```text
建团队 ──▶ 目标与 todo ──▶ 进度地图 ──▶ 汇报结论 ──▶ 本周纪要
 (表单)      (Agent)         (Agent)       (Agent)       (Agent)
               │               ▲             │
           负责人批准           │          负责人批准
                               │
                 成员在图上点选纠正，负责人会前交给 Agent，出新一版
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 建团队 | 负责人 | 团队与周期（`form.json`：团队、第一周从哪天算、进度从哪来、这季度有哪几件事） | 提交 |
| 目标与 todo | Agent | 目标与 todo | 负责人批准 |
| 进度地图 | Agent | 进度地图（`progress.html`） | 交付即进入下一步 |
| 汇报结论 | Agent | 汇报结论 | 负责人批准 |
| 本周纪要 | Agent | 本周纪要 | 交付即完成 |

周次写在进度地图的标题里。行为细节（意见怎么确认、版本怎么显示）以 Band 用户文档里这个工坊的那一页为准。

## 用起来

1. 在 Band 的工坊目录里选「每周 scrum」，建项目时填团队与周期，把成员加进项目。
2. 负责人看过目标与 todo 后批准，Agent 出这一周的进度地图。
3. 成员平时在图上的卡片、进度条、todo 上点选提纠正。
4. 会前负责人把图上待处理的意见交给 Agent，得到新一版；会上大家确认自己提的那条。
5. 负责人批准汇报结论；本周纪要随后交出。下一周在同一个项目里继续。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band dev examples/scrum
band check examples/scrum
```

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 一条常驻流程，每周出新一版而不是新建项目 | [`band/workshop.yaml`](band/workshop.yaml) |
| 新评论缺省不自动派回合（`defaultHandToAgent: false`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `progress` 阶段 |
| 把更早版本上没关的意见读进回合（`previousThreads`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `meeting` 阶段 |
| 让 Agent 出一个能被点选提意见的自包含网页 | [`band/agent/stages/progress.md`](band/agent/stages/progress.md) |
| 建项目表单怎么定义 | [`band/params/setup.schema.json`](band/params/setup.schema.json) |
| 让 Agent 回答「这个工坊怎么用」 | [`band/agent/skills/scrum-guide`](band/agent/skills/scrum-guide) |

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的 `id`、`name`、阶段与角色。
3. 改 `band/agent/` 里的说明，比如进度地图的版式。
4. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

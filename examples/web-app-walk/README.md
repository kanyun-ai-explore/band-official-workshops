# Web 应用走查

> 在真实页面上点选提意见，Agent 去重、分类、定级，发起人逐条裁定，再出一张跟踪表。

<table>
  <tr><td><b>适合</b></td><td>一个 Web 产品上线前或迭代后，拉一群人在真实页面上走一轮、集中提意见</td></tr>
  <tr><td><b>阶段</b></td><td>范围（填表）→ 走查（人）→ 汇总（Agent）→ 裁定（发起人）→ 跟踪（Agent），另有可随时点的中途汇总</td></tr>
  <tr><td><b>角色</b></td><td>发起人、参与人、开发</td></tr>
  <tr><td><b>产物</b></td><td>应用（Web 应用查看器，每一轮是一个版本）；中途汇总、汇总、跟踪表（文本）</td></tr>
  <tr><td><b>需要的连接</b></td><td>被测页面加一行走查 SDK（npm 包 <code>@kanyun-ai-infra/band-walk</code>），并允许被 Band 嵌入。建项目的人要先在 Band 里配好自己的模型</td></tr>
</table>

## 它解决什么

走查意见散在群聊和截图里，重复的多、没人定级、改没改也说不清。这个工坊让参与人在 Band 里直接打开被测页面，点元素、拖区域提意见，意见挂在那一轮的版本上。发起人和参与人都批准、结束走查后，Agent 把意见去重、分类、定级成一份能拍板的汇总；发起人在汇总上逐项裁定，Agent 再按裁定出跟踪表。

开发交了新构建，就在「范围」开新一轮：走查、汇总、裁定、跟踪顺着再走一遍，上一轮还没关的意见会带进新一轮的汇总。

## 流程

```text
范围 ──▶ 走查 ──▶ 汇总 ──▶ 裁定 ──▶ 跟踪
(表单)   (都批准)    (Agent)  (发起人)  (Agent)
  ▲                                     │
  └──────── 新构建：开新一轮 ────────────┘

走查期间随时可以点「中途汇总」（Agent，不经批准、不供下游用）
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 范围 | 开发或发起人 | 应用（`form.json`：被测地址、这一轮看什么、功能清单、构建号、其他允许打开的地址） | 提交 |
| 走查 | 发起人、参与人 | 应用上的意见 | 发起人和每个参与人都批准 |
| 中途汇总 | Agent | 中途汇总 | 手动开始，不经批准 |
| 汇总 | Agent | 汇总 | 进入裁定 |
| 裁定 | 发起人 | 汇总上的裁定意见 | 发起人批准 |
| 跟踪 | Agent | 跟踪表 | 交付即完成 |

撤回批准、改了意见再批准时，汇总和跟踪表会按新的意见自动重出。

## 用起来

1. 在被测页面里加走查 SDK 的一行 script，确认页面允许被 Band 嵌入。
2. 在 Band 的工坊目录里选「Web 应用走查」，建项目时填范围表单，把参与人加进项目。
3. 参与人打开「应用」，在页面上点元素、拖区域提意见；看完了各自批准。
4. Agent 交出汇总，发起人在汇总上逐项评论裁定，再批准；Agent 出跟踪表。
5. 右栏的「意见 × 版本」表按轮列出每条意见的状态。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band check examples/web-app-walk
```

这个工坊没有 `band dev` 用的夹具：「应用」查看器要打开一个真实的被测地址。

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 多角色、每个成员都要批准的门禁（`mode: every`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `walk` 阶段 |
| 通过以后还能再交新版本（开新一轮） | [`band/workshop.yaml`](band/workshop.yaml) 的 `scope` 阶段与 `submitBy` |
| 把意见带进 Agent 的回合（`threads`、`previousThreads`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `summary` 与 `track` 阶段 |
| 上游变了自动重出（`onUpstreamChange: regenerate`） | 同上 |
| 汇总怎么写才能让人拍板 | [`band/agent/stages/summary.md`](band/agent/stages/summary.md) |
| 建项目表单怎么定义 | [`band/params/scope.schema.json`](band/params/scope.schema.json) |
| 意见 × 版本表怎么配 | [`band/workshop.yaml`](band/workshop.yaml) 的 `views.panels.right` |

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的 `id`、`name`、阶段与角色。
3. 改 `band/agent/` 里的说明，比如汇总的定级口径。
4. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

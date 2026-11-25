# 1v1 教具

> 把一条完整的教具生产链路搬到 Band 上：提需、规格、策略、研发、检查、验收、发布、回填。

<table>
  <tr><td><b>适合</b></td><td>写工坊时参考：产物落在目标仓库里、阶段跑业务 CI、外部系统触发建项目</td></tr>
  <tr><td><b>阶段</b></td><td>需求 → 规格 → 策略 → 工程 → 检查 → 验收 → 发布 → 回填</td></tr>
  <tr><td><b>角色</b></td><td>教研、教具研发、设计</td></tr>
  <tr><td><b>产物</b></td><td>需求（外部 issue）；规格、原子指令集、使用手册、配置说明、变更声明、源码（都在教具仓库里）；构建包（工坊自带的教具预览）；发布版本（外部）；回填（内容仓库里）</td></tr>
  <tr><td><b>需要的连接</b></td><td>两个目标仓库（教具仓库、内容仓库，示例里是占位地址）、issue 触发、业务 CI 与发布任务</td></tr>
</table>

## 它是什么

一份**建模示例**：把一个真实团队的教具生产流程写成工坊，看一条长链路在 Band 里怎么表达。仓库地址是占位的，发布任务 [`band/jobs/publish.mjs`](band/jobs/publish.mjs) 故意直接失败，照抄前要换成你自己的仓库、CI 和发布脚本。想直接用的课堂教具，看 [`teaching-tool`](../teaching-tool)。

一个项目是一个教具，一次流程实例是一次迭代。一个阶段只写一个仓库：代码与规格写教具仓库，回填写内容仓库。

## 流程

```text
需求 ──▶ 规格 ──▶ 策略 ──▶ 工程 ──▶ 检查 ──▶ 验收 ──▶ 发布 ──▶ 回填
(issue)  (Agent)  (Agent)  (Agent)   (CI)     (人)     (任务)   (Agent，手动开始)
          │        │                  │                          │
      教研+研发   教研批             失败交回工程                   教研批
       都批准
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 需求 | 外部 issue 触发 | 需求快照 | 播种 |
| 规格 | Agent | 规格 | 教研和教具研发都批准 |
| 策略 | Agent | 原子指令集、使用手册、配置说明、变更声明 | 教研批准 |
| 工程 | Agent | 源码、构建包 | 交付即进入检查 |
| 检查 | 业务 CI | 检查结果 | 通过；失败时意见开到构建包上并交给 Agent |
| 验收 | 教研、设计 | 预览上的意见 | 两方都批准 |
| 发布 | 发布任务 | 发布版本 | 任务成功 |
| 回填 | Agent | 回填 | 教研批准 |

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band dev examples/aitutor-tool
band check examples/aitutor-tool
```

夹具里的教具是一个自己写的小教具（[`band/dev/tool-bundle.ts`](band/dev/tool-bundle.ts)），资源接口是假的（[`band/dev/resources.ts`](band/dev/resources.ts)）。

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 产物存在目标仓库里（`storage: git`、`repo`、`paths`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `repos` 与 `artifactTypes` |
| 外部事件触发建流程实例（`triggers`） | [`band/workshop.yaml`](band/workshop.yaml) |
| 阶段跑一条命令（`check`、`publish` 的 `run`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `checks`、`publish` 阶段 |
| 工坊自带查看器：沙箱 iframe 里的预览宿主、自注册锚点 | [`band/views/tool-preview/`](band/views/tool-preview) |
| 往阶段卡上加一行只读状态（`stage.extras`） | [`band/views/release/plugin.yaml`](band/views/release/plugin.yaml) |
| 某个角色只看一部分面板 | [`band/workshop.yaml`](band/workshop.yaml) 的 `views.roles` |
| 多个阶段的说明怎么分开写 | [`band/agent/stages/`](band/agent/stages) |

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

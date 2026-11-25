# 网页

> 一句话需求做一个内容页面，预览、评论、批准、分享。

<table>
  <tr><td><b>适合</b></td><td>活动页、落地页、介绍页这类单页或少量页的普通内容页面</td></tr>
  <tr><td><b>阶段</b></td><td>做网页（Agent），负责人批准</td></tr>
  <tr><td><b>角色</b></td><td>作者、负责人</td></tr>
  <tr><td><b>产物</b></td><td>网页（HTML / CSS / JS，网页查看器，可导出 PDF、PNG）</td></tr>
  <tr><td><b>需要的连接</b></td><td>无。建项目的人要先在 Band 里配好自己的模型</td></tr>
</table>

## 它解决什么

想要一个能直接打开看的页面，又不想为它建仓库、搭部署。建项目时写一句需求，Agent 做出一版页面，存在 Band 的版本里；大家在网页查看器里预览，点页面元素提意见，负责人批准后把产物页链接分享出去。不部署、不带后端和数据库。

这是官方工坊里最小的一个：一个 Agent 阶段、一道批准。

## 流程

```text
一句话需求 ──▶ 做网页 ──▶ 负责人批准
               (Agent)
                  ▲          │
                  └─ 点元素提意见、交给 Agent 改 ┘
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 做网页 | Agent | 网页（`index.html`） | 负责人批准 |

## 用起来

1. 在 Band 的工坊目录里选「网页」，建项目时写一句话需求，比如「周末咖啡市集的活动页」。
2. Agent 交出第一版后，在网页查看器里点页面上的标题、按钮、段落提意见。
3. 把意见交给 Agent 改出新版本；满意了负责人批准，分享产物页链接。

需求里没给的店名、日期、联系方式，Agent 会写成明显的示例值，在对话里告诉它真值就会换上。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band dev examples/web-page
band check examples/web-page
```

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 写第一个工坊，越小越好 | [`band/workshop.yaml`](band/workshop.yaml) |
| 产物用网页查看器、意见落在页面元素上 | [`band/workshop.yaml`](band/workshop.yaml) 的 `views.artifactTypes` |
| 需求含糊时 Agent 怎么交第一版 | [`band/agent/instructions.md`](band/agent/instructions.md) |
| 给 Agent 一份页面模板与构建脚本 | [`band/agent/skills/web-page-template`](band/agent/skills/web-page-template) |
| 让 Agent 回答「这个工坊怎么用」 | [`band/agent/skills/web-page-guide`](band/agent/skills/web-page-guide) |
| 本地调试夹具 | [`band/dev/fixture.ts`](band/dev/fixture.ts) |

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的 `id`、`name`、阶段与角色。
3. 改 `band/agent/` 里的说明，换成你自己的页面模板。
4. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

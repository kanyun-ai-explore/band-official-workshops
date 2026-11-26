# 插画

> 先出三版色调概念稿，美术指导挑一版，再按选中的那版出主视觉。

<table>
  <tr><td><b>适合</b></td><td>海报、封面这类先定方向再精修的插画</td></tr>
  <tr><td><b>阶段</b></td><td>概念稿（出三版、挑一版）→ 主视觉，美术指导批两道</td></tr>
  <tr><td><b>角色</b></td><td>美术指导、插画师</td></tr>
  <tr><td><b>产物</b></td><td>概念稿、主视觉（都用图片查看器）</td></tr>
  <tr><td><b>需要的连接</b></td><td>无</td></tr>
</table>

## 它解决什么

插画最怕方向定错了才发现。这里 Agent 先并行出三版色调不同的概念稿，美术指导在候选网格里挑一版，其余标「不用了」；再按选中的那版出主视觉，在图上框一块区域提意见，改到满意后批准。

## 流程

```text
概念稿 ──▶ 主视觉
(Agent ×3)  (Agent)
   │           │
美术指导挑一版  美术指导批准
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 概念稿 | Agent | 三版概念稿 | 美术指导挑一版 |
| 主视觉 | Agent | 主视觉 | 美术指导批准 |

## 用起来

1. 在 Band 的工坊目录里选「插画」，建项目。
2. 三版概念稿出来后在候选网格里挑一版。
3. 在主视觉上框选区域提意见，交给 Agent 改；满意了批准。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band dev examples/illustration
band check examples/illustration
```

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 并行出几版、人挑一版（`fanOut` + `per: pick`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `concept` 阶段 |
| 图片产物上按区域提意见 | [`band/workshop.yaml`](band/workshop.yaml) 的 `views.artifactTypes`（`anchors: [region]`） |
| 只用 `custom` 布局摆面板 | [`band/workshop.yaml`](band/workshop.yaml) 的 `views` |
| 本地调试夹具（含示例图） | [`band/dev/`](band/dev) |

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的阶段与角色。
3. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

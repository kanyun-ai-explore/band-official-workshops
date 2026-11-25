# 营销合规

> 营销文案的合规评审：法务对着合规清单看原文，撰稿人按意见改稿。

<table>
  <tr><td><b>适合</b></td><td>文案写在外部文档里，上线前要法务过一遍极限词、效果承诺、价格标注</td></tr>
  <tr><td><b>阶段</b></td><td>起草（Agent），法务批准</td></tr>
  <tr><td><b>角色</b></td><td>法务、撰稿</td></tr>
  <tr><td><b>产物</b></td><td>文案（外部产物，真源在外部文档里，交付时快照进 Band，用外部文档查看器）</td></tr>
  <tr><td><b>需要的连接</b></td><td>一个外部文档来源（示例夹具里是在线文档）</td></tr>
</table>

## 它是什么

一份**示例工坊**，展示两件事：产物的真源不在 Band 里（`storage: external`），以及同一个项目里不同角色看到不同的面板。法务的右栏多一个「合规清单」：按规则扫快照里的原文，点一项就在原文那一段上开一条意见；撰稿人只看意见栏。

## 流程

```text
起草 ──▶ 法务批准
(Agent)
  ▲          │
  └─ 法务在原文上提意见，撰稿人或 Agent 改 ┘
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 起草 | Agent | 文案快照 | 法务批准 |

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band dev examples/compliance
band check examples/compliance
```

夹具里有同一份海报文案的两版快照：第一版满是极限词和效果承诺，第二版按法务意见改过，可以看意见怎么跟着原文走、原文删掉后意见怎么提示。地址栏加 `?role=writer` 换成撰稿人看。

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 外部产物与外部文档查看器 | [`band/workshop.yaml`](band/workshop.yaml) 的 `artifactTypes` 与 `views.artifactTypes` |
| 按角色给不同的面板（`views.roles`） | [`band/workshop.yaml`](band/workshop.yaml) |
| 工坊自带一块专用面板 | [`band/views/compliance/plugin.yaml`](band/views/compliance/plugin.yaml) |
| 规则写成纯函数，换工坊只改这里 | [`band/views/compliance/rules.ts`](band/views/compliance/rules.ts) |
| 改了自定义状态的显示文字（`statusLabels`） | [`band/workshop.yaml`](band/workshop.yaml) |
| 外部快照的夹具怎么写 | [`band/dev/fixture.ts`](band/dev/fixture.ts) |

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

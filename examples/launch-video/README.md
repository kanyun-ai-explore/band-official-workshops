# 宣传视频

> 演示用的六阶段宣传视频流程：主视觉一次出三版，导演和设计挑中同一版才定。

<table>
  <tr><td><b>适合</b></td><td>写工坊时参考：扇出多版、多人一起挑、阶段级 Agent 这几种写法</td></tr>
  <tr><td><b>阶段</b></td><td>脚本 → 分镜 → 主视觉 → 配音 → 成片 → 配乐</td></tr>
  <tr><td><b>角色</b></td><td>导演、设计、品牌</td></tr>
  <tr><td><b>产物</b></td><td>脚本、调研（文本）；分镜、主视觉（图片查看器）；成片（媒体查看器）</td></tr>
  <tr><td><b>需要的连接</b></td><td>分镜、配音两个阶段各挂一个专职 Agent（<code>storyboard</code>、<code>narrator</code>），你的 Band 里要有同名 Agent；配乐交给外部执行</td></tr>
</table>

## 它是什么

这是一份**演示定义**，不是能直接上手的成品：它对应 Band 离线演示里的「新学期宣传片」项目，用来展示几种不常见的写法。想真的做视频，从 [`ai-short`](../ai-short) 开始。

## 流程

```text
脚本 ──▶ 分镜 ──────────────┐
  │                          ▼
  └──▶ 主视觉 ×3 ──▶ 配音 ──▶ 成片 ──▶ 配乐
       (导演和设计挑同一版)            (外部)
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 脚本 | Agent | 脚本、调研（过程文档） | 导演批准 |
| 分镜 | 专职 Agent `storyboard` | 分镜 | 设计批准 |
| 主视觉 | Agent，扇出三版 | 主视觉 | 导演和设计各挑一版，挑到同一版才定 |
| 配音 | 专职 Agent `narrator` | 无独立产物 | 交付即进入下一步 |
| 成片 | Agent | 成片 | 导演批准 |
| 配乐 | 外部执行 | 无 | 外部回报 |

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band check examples/launch-video
```

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 扇出三版、两个人都挑中同一版才定（`per: pick`、`mode: all`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `kv` 阶段 |
| 某一个阶段换成专职 Agent | [`band/workshop.yaml`](band/workshop.yaml) 的 `board`、`voice` 阶段 |
| 过程文档：能看能搜、不评审（`role: process`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `research` 产物 |
| 建项目的人可以挑自己的模型配置（`userModelKey: allow`） | [`band/workshop.yaml`](band/workshop.yaml) |
| 角色的简写（只写权限列表） | [`band/workshop.yaml`](band/workshop.yaml) 的 `roles` |

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

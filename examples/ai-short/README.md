# AI 短片

> 一段话梗概做成一条短片：剧本 → 角色与风格 → 分镜静帧 → 镜头生成 → 剪辑合成。

<table>
  <tr><td><b>适合</b></td><td>想用 AI 做一条 15 到 60 秒的短片，又想在关键几步由导演把关</td></tr>
  <tr><td><b>阶段</b></td><td>剧本 → 角色与风格 → 分镜静帧 → 镜头生成 → 剪辑合成，全部 Agent 做，导演批剧本、静帧和成片</td></tr>
  <tr><td><b>角色</b></td><td>导演、编剧</td></tr>
  <tr><td><b>产物</b></td><td>剧本（文本）；角色与风格（实体查看器）；分镜静帧（图片查看器）；镜头、成片（媒体查看器）</td></tr>
  <tr><td><b>需要的连接</b></td><td>建项目的人要先在 Band 里配好自己的模型。Agent 要用 <code>band-video</code> 环境（ffmpeg、Chromium、中文字体）与 <code>@kanyun-ai-infra/agent-band-media</code>、<code>@kanyun-ai-infra/agent-launch-video</code> 两个插件</td></tr>
</table>

## 它解决什么

从一段话梗概到成片，中间每一步都可能跑偏，而生成镜头最花钱。这个工坊把流程拆成五步，每个镜头从剧本起就有一个固定的 id，之后的静帧、镜头、成片都按这个 id 对上，意见跟着镜头走。门禁放在分镜静帧：导演批过画面，才去生成镜头。

## 流程

```text
剧本 ──▶ 角色与风格 ──▶ 分镜静帧 ──▶ 镜头生成 ──▶ 剪辑合成
(Agent)    (Agent)        (Agent)       (Agent)       (Agent)
  │                         │                           │
导演批准                  导演批准                    导演批准
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 剧本 | Agent | 剧本（每个镜头一个 id） | 导演批准 |
| 角色与风格 | Agent | 角色与风格 | 交付即进入下一步 |
| 分镜静帧 | Agent | 每个镜头一张静帧，带 `storyboard.json` | 导演批准 |
| 镜头生成 | Agent | 每个镜头一段视频 | 交付即进入下一步 |
| 剪辑合成 | Agent | 成片 | 导演批准 |

镜头生成的输入输出写成固定接口（[`band/agent/stages/shots.md`](band/agent/stages/shots.md)）：接了视频生成模型就用模型出片，没接时降级为「静帧加运镜」，换生成方式不用改工坊定义。

## 用起来

1. 在 Band 的工坊目录里选「AI 短片」，建项目时写一段梗概，比如「一只猫在雨里找到回家的路」。
2. 在剧本上选中文字提意见，满意了导演批准。
3. 静帧出来后，在图上框出要改的地方；导演批准后才生成镜头。
4. 在镜头和成片上按时间点提意见，Agent 只改那一个镜头；导演批准成片即完成。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band check examples/ai-short
```

这个工坊没有 `band dev` 用的 `fixture.ts`。[`band/dev/samples/`](band/dev/samples) 放了一组示例输入输出（梗概、剧本、镜头表），可以先看各阶段交的东西长什么样。

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 一个 id 贯穿多个阶段，意见跟着镜头走 | [`band/agent/instructions.md`](band/agent/instructions.md) 的「镜头 id」 |
| 门禁放在花钱的步骤之前 | [`band/workshop.yaml`](band/workshop.yaml) 的 `stills` 阶段 |
| 每种产物用不同的官方查看器与锚点 | [`band/workshop.yaml`](band/workshop.yaml) 的 `views.artifactTypes` |
| 阶段的输入输出写成固定接口 | [`band/agent/stages/shots.md`](band/agent/stages/shots.md)、[`cut.md`](band/agent/stages/cut.md) |
| 给 Agent 一个批量出图脚本 | [`band/agent/skills/ai-short-images`](band/agent/skills/ai-short-images) |

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的 `id`、`name`、阶段与角色。
3. 改 `band/agent/` 里的说明，比如片长、画幅和镜头数。
4. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

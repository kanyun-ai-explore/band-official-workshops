# 视频

> 一句话做一条短视频：剧本 → 分镜 → 渲染成片，导演每步批准。

<table>
  <tr><td><b>适合</b></td><td>几十秒到几分钟的讲解、宣传短视频</td></tr>
  <tr><td><b>阶段</b></td><td>剧本 → 分镜 → 渲染，导演批三道</td></tr>
  <tr><td><b>角色</b></td><td>导演、编剧</td></tr>
  <tr><td><b>产物</b></td><td>剧本（文本查看器）、分镜（镜头表查看器）、成片（音视频查看器）</td></tr>
  <tr><td><b>需要的连接</b></td><td>无。建项目的人要有自己的模型配置（<code>userModelKey: require</code>）；渲染要 Agent 的运行环境里有 ffmpeg、Chromium 和中文字体（工坊声明了 <code>band-video</code> 环境与两个 Agent 插件）</td></tr>
</table>

## 它解决什么

做短视频，改一处往往要从头返工。这里把它拆成剧本、分镜、成片三份产物：在剧本上选中文字提意见，在分镜上按镜头提意见，在成片上按时间点提意见。分镜批准了新版，成片会按新分镜自动重渲。

## 流程

```text
剧本 ──▶ 分镜 ──▶ 渲染 ──▶ 成片
(Agent)  (Agent)  (Agent)
   │        │        │
 导演批准  导演批准  导演批准
            └─ 分镜出新版 → 成片自动重渲 ┘
```

| 阶段 | 谁做 | 产出 | 通过条件 |
|---|---|---|---|
| 剧本 | Agent | 剧本 | 导演批准 |
| 分镜 | Agent | 分镜（镜头表） | 导演批准 |
| 渲染 | Agent | 成片 | 导演批准 |

## 用起来

1. 在 Band 的工坊目录里选「视频」，建项目，写一句要做什么。
2. 剧本出来后选中文字提意见，交给 Agent 改，满意了批准。
3. 分镜里按镜头提意见；批准后进入渲染。
4. 成片上按时间点提意见；看成片时在工具栏点「分镜」，镜头表与播放器联动。

## 本地调试

```bash
npm install -g @kanyun-ai-infra/band-cli
band dev examples/video
band check examples/video
```

## 想借鉴它的哪里

| 想学 | 看 |
|---|---|
| 上游改了下游自动重做（`onUpstreamChange: regenerate`） | [`band/workshop.yaml`](band/workshop.yaml) 的 `render` 阶段 |
| 每种产物配一个官方查看器和锚点 | [`band/workshop.yaml`](band/workshop.yaml) 的 `views.artifactTypes` |
| 给 Agent 装插件、指定运行环境 | [`band/workshop.yaml`](band/workshop.yaml) 的 `agents.rondo` |
| 阶段说明怎么写 | [`band/agent/stages/`](band/agent/stages) |
| 工坊自带的面板插件（时间轴，现在不摆进页面，留给老项目） | [`band/views/timeline/`](band/views/timeline) |
| 本地调试夹具（含示例音视频） | [`band/dev/`](band/dev) |

## 改成你自己的

1. 复制这个目录。
2. 改 `workshop.yaml` 里的阶段与角色。
3. 改 `band/agent/stages/` 里每一步的说明。
4. `band check` 通过后，按 [文档](https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs) 发布到你的 Band。

## 许可

Apache-2.0，见仓库根目录的 [LICENSE](https://github.com/kanyun-ai-explore/band-official-workshops/blob/main/LICENSE)。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/hero-dark.svg">
    <img alt="Band 官方工坊" src=".github/assets/hero-light.svg" width="100%">
  </picture>
</p>

<h1 align="center">Band 官方工坊</h1>

<p align="center">
  工坊是 Band 里「一类工作怎么做」的定义：几个阶段、谁来批、产物长什么样、Agent 怎么做。<br>
  这里是官方工坊的完整定义，装上就能用，也可以复制一份改成自己的。
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@kanyun-ai-infra/band-cli"><img alt="band-cli" src="https://img.shields.io/npm/v/@kanyun-ai-infra/band-cli?label=band-cli"></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/badge/license-Apache--2.0-blue"></a>
  <a href="https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs"><img alt="docs" src="https://img.shields.io/badge/docs-工坊开发-3462e6"></a>
</p>

<p align="center">
  <a href="https://github.com/kanyun-ai-explore/band-official-plugins/tree/main/docs">文档</a> ·
  <a href="#工坊一览">工坊一览</a> ·
  <a href="#想做什么看哪个">想做什么看哪个</a> ·
  <a href="https://github.com/kanyun-ai-explore/band-official-plugins">官方插件</a> ·
  <a href="https://kanyun-ai-explore.github.io/band/">了解 Band</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/shot-workshop-dark.png">
  <img alt="官方工坊详情页：流程与阶段" src=".github/assets/shot-workshop-light.png" width="100%">
</picture>

## 这是什么

一个工坊 = 一个目录：一份 `workshop.yaml`（阶段、产物、角色、批准规则）加一份写给 Agent 的说明（`agent/`）。Band 读它，就知道项目页怎么摆、谁在什么时候该做什么、Agent 每一步该交什么。

这些工坊随 Band 一起发布，是**能直接用的成品，也是写工坊时的活参照**：阶段怎么拆、门禁放哪、提示词怎么分层、夹具怎么写，都能在里面找到。

## 30 秒跑起来

只需要 Node 22.19+ 和 npm 上的包。

```bash
npm install -g @kanyun-ai-infra/band-cli

# 取一份示例工坊到本地
band new workshop ~/my-workshop --example doc-writing

# 起本地调试：模拟项目、夹具数据、官方插件都带好了
band dev ~/my-workshop

# 改完校验
band check ~/my-workshop
```

## 工坊一览

「官方」是 Band 里装好就能用的成品；「示例」是写工坊时的参照，演示某几种写法，有的要接上你自己的系统才跑得起来。每个目录里的 `README.md` 写了它的流程、怎么用、值得读哪些文件。

| 工坊 | 类型 | 一句话 | 阶段 | 看点 |
|---|---|---|---|---|
| [`web-page`](examples/web-page) | 官方 | 一句话需求做一个内容页面，预览、评论、批准、分享 | 做网页 | 最小的单 Agent 阶段；网页查看器 |
| [`doc-writing`](examples/doc-writing) | 官方 | 写需求 → 文稿 → 主管批准即定稿 | 写需求 → 文稿 | 单一批准点；按意见改稿 |
| [`content-review`](examples/content-review) | 官方 | 稿件机审 + 人审，一个模板四个变体 | 收稿 → 机审 → 改稿 | 工坊自带插件；变体怎么复用 |
| [`analysis`](examples/analysis) | 官方 | 上传数据，拆题、取数，出一页分析报告 | 收数 → 拆题 → 取数 → 分析 | 交了数据才开工；先定口径 |
| [`teaching-tool`](examples/teaching-tool) | 官方 | 一句需求做课堂教具，附使用说明 | 教学设计 → 制作 → 使用说明 | 自检脚本；每步老师批准 |
| [`web-app-walk`](examples/web-app-walk) | 官方 | 在真实页面上点选提意见，Agent 去重、分类、定级 | 范围 → 走查 → 汇总 → 裁定 → 跟踪 | 多角色；意见汇总回流；一轮接一轮 |
| [`scrum`](examples/scrum) | 官方 | 团队每周的进度地图、汇报与纪要，一条流程一直用 | 建团队 → 目标 → 进度 → 汇报 → 纪要 | 常驻流程；更早版本的意见带进回合 |
| [`ai-short`](examples/ai-short) | 官方 | 从一段梗概到成片的短片流程 | 剧本 → 角色 → 静帧 → 镜头 → 剪辑 | 阶段间按镜头 id 贯通 |
| [`video`](examples/video) | 官方 | 一句话做一条短视频：剧本、分镜、渲染成片 | 剧本 → 分镜 → 渲染 | 镜头表与音视频查看器；分镜改了成片自动重渲 |
| [`visual`](examples/visual) | 示例 | 一句话需求出三版 PPT、海报或信息图，挑一版再导出 | 写需求 → 出三版 → 定稿 → 导出 | 扇出多版、人挑一版；Agent 插件与环境 |
| [`compliance`](examples/compliance) | 示例 | 营销文案合规评审，法务看合规清单 | 起草 | 外部产物；按角色给面板 |
| [`coverage`](examples/coverage) | 示例 | 从起草、评审到定稿导入与外部检查 | 需求 → 起草 → 评审 → 定稿 → 外部检查 | 意见由提出人确认；带截止时间的外部检查 |
| [`aitutor-tool`](examples/aitutor-tool) | 示例 | 教具生产链路：提需到回填，对接业务仓库 | 需求 → 规格 → … → 发布 → 回填 | 产物进目标仓库；issue 触发；跑 CI |
| [`launch-video`](examples/launch-video) | 示例 | 六阶段宣传视频，主视觉两人挑中同一版才定 | 脚本 → 分镜 → 主视觉 → 配音 → 成片 → 配乐 | 多人挑选；阶段级专职 Agent |
| [`illustration`](examples/illustration) | 示例 | 三版色调概念稿挑一版，再出主视觉 | 概念稿 → 主视觉 | 候选网格里挑一版；图上框选提意见 |

## 想做什么，看哪个

| 我想做 | 先看 |
|---|---|
| 写第一个工坊，越小越好 | [`web-page/band/workshop.yaml`](examples/web-page/band/workshop.yaml) |
| 加一道人工批准门禁 | [`doc-writing/band/workshop.yaml`](examples/doc-writing/band/workshop.yaml) 的 `gate` |
| 让建项目时先填一张表 | [`analysis/band/params`](examples/analysis/band/params) |
| 给 Agent 写分层说明与 skill | [`content-review/band/agent`](examples/content-review/band/agent) |
| 工坊自带一块专用界面 | [`content-review/band/views`](examples/content-review/band/views) |
| 一个模板复用成多个变体 | [`content-review/band/views/checklist/variants`](examples/content-review/band/views/checklist/variants) |
| 多人多角色、意见汇总 | [`web-app-walk`](examples/web-app-walk) |
| 一次出几版、让人挑 | [`visual`](examples/visual) |
| 产物放在 Band 之外（外部文档、目标仓库） | [`compliance`](examples/compliance)、[`aitutor-tool`](examples/aitutor-tool) |
| 上游改了，下游自动重做 | [`video/band/workshop.yaml`](examples/video/band/workshop.yaml) 的 `onUpstreamChange` |
| 写本地调试用的夹具 | 任一工坊的 `band/dev/` |

## 一个工坊长什么样

```text
examples/<名>/
├── README.md            # 这个工坊做什么、怎么用、值得读哪些文件
└── band/
    ├── workshop.yaml    # 阶段、产物、角色、批准规则
    ├── agent/           # 写给 Agent 的总说明、阶段说明、skill
    ├── params/          # 建项目或阶段开始前的参数表单（JSON Schema）
    ├── views/           # 工坊自带的界面插件（可选）
    └── dev/             # 本地调试夹具，不随工坊发布
```

## 参与

欢迎复制、改写、提 issue。本仓由 Band 主仓单向导出、由 Band 团队同步维护，目前还不接收外部 PR；想要的改动请先开 issue 说明。

## 许可

[Apache-2.0](LICENSE)

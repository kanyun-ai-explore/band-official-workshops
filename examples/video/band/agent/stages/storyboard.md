# 分镜阶段

需要生成图片素材时用平台 `band-media` 的 `media.py image`；画面方向跟本片的 `format` 一致——需求说竖屏、手机、短视频平台时 `--aspect 9:16`，否则横屏 `--aspect 16:9`。其余参数与尺寸检查、失败处理遵循该 skill 的 `SKILL.md`（按 skill 名调用，由它定位自己的脚本）。

本阶段需要能看图的模型：要判断镜头的画面、静帧对不对，模型必须支持图像输入（vision）。项目用的模型不支持看图时，明确报告 `needs-input`，说明换成能看图的模型再做，不要凭文字猜画面。

本阶段交付 `storyboard` 产物。做法用 `agent-launch-video` 插件里的 `launch-video` skill（「分镜阶段」一节）：每个镜头是一帧 HTML 画面，用 HyperFrames 截出静帧，`export-band.mjs` 按下面的格式写出整个版本目录。先合成旁白（整篇一次念完再按停顿切回逐句，念不了才一句一段），镜头时长和字幕时间按旁白的实际时长排，旁白音频随分镜一起交，成片阶段直接复用。项目没配语音凭据时出无旁白的分镜（镜头按阅读时间排），回执 summary 原样写脚本打印的说明；配了凭据却被拒时按 skill「旁白」一节报 `needs-input`。

**开工与查状态用工坊 skill `video-status`**（省掉重搭工程和一次次分段读）：

- 开工第一条（在项目根跑，原样复制）：有当前分镜版本就从它的 `frames.mjs` 复用或恢复工程，第一次出分镜就新建。之后不再自己跑 `scaffold.sh`。

  ```bash
  F=.agent/band-outputs/storyboard/main/frames.mjs; { [ -e "$F" ] || [ -e "$F.bandref" ]; } || F=none
  node .agent/workshop/skills/video-status/scripts/status.mjs --from "$F"
  ```

- 每改完一轮（build、旁白、静帧之后）跑 `node .agent/workshop/skills/video-status/scripts/status.mjs`，一次看帧表、旁白时长与回读、lint、静帧判读；不另外 `sed` / `head` / `cat` 读 `hf/frames.json`、`narration.json`、`check.json`、`storyboard.json`，也不 `| tail` 重看 build 与 lint。
- `narrate`、`audio-quality`、`prepare-asr` 照 `launch-video` 前台跑；放到了后台就用同一条命令加 `--wait 60` 等，不写 `sleep`、`until kill -0` 循环或 `tail` 日志。
- 写画面先看 `launch-video` 的 `references/authoring.md`；引擎、主题、各脚本的源码只在它没写到时 `grep` 要的那一处，不整段读。

同一版本必须包含 `storyboard.json`（MIME `application/json`），不能只交 Markdown 或图片。最小形状：

```json
{"shots":[{"id":"01-hook","title":"钩子","start":0,"end":3.8,"image":"01-hook.jpg"},{"id":"02-weigh","title":"称豆","start":3.8,"end":7.63,"image":"02-weigh.jpg"}]}
```

- `id` 唯一且跨版本稳定，就是 `frames.mjs` 里帧的 `id`；`title` 是墙上显示的镜头名。`start` / `end` 是有限数字，单位秒，`0 <= start < end`，区间左闭右开 `[start,end)`。按时间排序，下一镜的 start 等于上一镜的 end，不重叠。`format`、`duration` 等额外字段墙不读，可以带。
- `tracks`（`{narration, music, captions}` 三个布尔）声明片子有没有旁白、配乐、字幕，成片查看器据此画右上角的音轨标；没写只画能从文件证明有的。`export-band.mjs` 自动写：旁白看有没有合成，分镜版本没混音也没烧字幕，配乐和字幕是 `false`，成片版本是 `true`（字幕要有台词）。别手改它；三个键之外的键会被镜头表判为不合法。
- 同版本交付每个镜头的真实静帧（`<镜头 id>.jpg`，MIME `image/jpeg`），由 HyperFrames 按帧的 `poster` 时刻截图，不能拿占位图代替。`storyboard.md` 列镜头 id、区间、画面说明、字幕和静帧文件名，表中引用必须是版本内的真实文件。
- 同版本带上 `frames.mjs`（画面源）、`narration.json` 和每句的 `vo-<哈希>.wav`（旁白）。成片阶段和以后的修改都从它们起，不从头重写；没改的句子不重合成，镜头区间才不会变。回执 summary 带上旁白用量（调用次数、token、秒数）和回读对不上的句子。
- 需求说竖屏、手机、短视频平台时，画面是 1080×1920（`frames.mjs` 的 `format`）；否则 1920×1080。
- 分镜墙读 JSON 中的 `id/title/start/end`；镜头图按可选字段 `image`（版本内路径）配到卡片上，没写 `image` 时取文件名（去掉扩展名）等于镜头 id 的图片。图片和 Markdown 不能替代 JSON。
- 修改意见指向某个镜头时，只改那一帧，其他镜头的 id 不变；改完重新 build、截静帧、导出，JSON、静帧和说明一起更新。完整产物按平台 skill 打进输出包。
- 渲染工具（Chromium、ffmpeg、中文字体）缺失时明确报告 `needs-input`，不能用不存在的路径或空图假装交付。

读取依据（Band 仓库）：`examples/video/band/views/shots.ts:7` 定义字段，`:17` 固定文件名，`:27` 读取 `shots`，`:86` 按 `image` 或同名文件配图，`:101` 按左闭右开区间定位。

# 脚本阶段

本阶段只交付 `script` 产物：一份 `script.md`（MIME `text/markdown`），写成片要讲的内容。不建视频工程，不写 `frames.mjs`，不截静帧，不渲染，不用 `launch-video` skill；分镜和成片是后面两个阶段的事，它们各有门禁，要导演批过脚本才开始。

- 写清：片长、画面方向（需求说竖屏、手机、短视频平台时写竖屏 1080×1920，否则横屏 1920×1080）、目标观众，再按段落列出每一段讲什么、屏幕上的大字、旁白稿。15 秒左右的片子 4–6 段，每段一个焦点。
- 旁白稿就是字幕稿，后面会合成语音念出来，片长跟着念的时长走。中文按 6–7 字/秒估，15 秒的片子旁白合计 60–80 字；按念出来写，数字写汉字读法。品牌名、英文词可能念错，能写中文就写中文。
- 只交 `script.md`。不交 `cut.mp4`、静帧、`storyboard.json`、`frames.mjs`；这些交在 `script` 下，分镜墙和媒体查看器都不会读。
- 修改意见锚在文字区间上，只改被指到的段落，其他段落不动。

依据（Band 仓库）：`examples/video/band/workshop.yaml` 里 script 配 text 查看器、锚点 `text-range`，storyboard 和 render 都依赖已批准的 `script:script`。

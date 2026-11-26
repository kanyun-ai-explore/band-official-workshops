# 成片阶段

需要生成图片素材时用平台 `band-media` 的 `media.py image`；画面方向跟本片的 `format` 一致——需求说竖屏、手机、短视频平台时 `--aspect 9:16`，否则横屏 `--aspect 16:9`。其余参数与尺寸检查、失败处理遵循该 skill 的 `SKILL.md`（按 skill 名调用，由它定位自己的脚本）。

本阶段需要能看图的模型：导出后要抽帧核字幕、画面与中文显示，模型必须支持图像输入（vision）。项目用的模型不支持看图时，明确报告 `needs-input`，说明换成能看图的模型再做，不要凭文字猜画面。

本阶段交付 `cut` 产物，包含真正可播放的成片文件。做法用 `agent-launch-video` 插件里的 `launch-video` skill（「成片阶段」一节）：从 `frames.mjs` 生成 HyperFrames 工程，在沙箱里用 Chromium 渲染，`export-band.mjs` 检查输入后现混一次、写出整个版本目录（检查项以 skill「成片阶段」第 3 步为准）。声音有三层：旁白（先整篇一次念完再切句，按项目配的语音凭据或模型服务念，复用分镜带来的句子）、底乐、音效，导出时混进 `cut.mp4`。旁白那条路没配好时出无旁白的成片（底乐 + 音效），回执里原样写脚本打印的说明，告诉用户找工坊管理员；配好了却被拒时报 `needs-input`，不交无旁白的片子。

- 成片固定叫 `cut.mp4`（MIME `video/mp4`，H.264 视频 + AAC 音频），修改后沿用这个路径，便于时间码意见定位。尺寸跟分镜一致：竖屏 1080×1920，横屏 1920×1080。单个文件不超过 8 MiB。不要只交脚本、剪辑方案、截图或改了扩展名的占位文件。
- 源：修改请求的 `kind` 是 `upstream-change`（分镜批准了新版本，自动重渲或成员点了「刷新」）时，一律用上游已批准分镜版本里的 `frames.mjs`，不用当前成片里的旧份——成片阶段里以前按意见改过的镜头不会自动带过来，回执 summary 里写明「按新分镜重渲，成片阶段里之前的改动没有沿用」。其他情形：当前成片版本里有 `frames.mjs` 就用它（成片阶段改过），否则用上游已批准分镜版本里的 `frames.mjs`。都没有时报 `needs-input`。
- **开工与查状态用工坊 skill `video-status`**：按上一条选好源，第一条命令用它准备工程，复用或恢复，之后不再自己跑 `scaffold.sh`。上游分镜的源是 `.agent/band-inputs/storyboard/storyboard/main/frames.mjs`，当前成片的是 `.agent/band-outputs/cut/main/frames.mjs`：

  ```bash
  node .agent/workshop/skills/video-status/scripts/status.mjs --from <选好的 frames.mjs>
  ```

  每改完一轮不带 `--from` 再跑一次看帧表、旁白、lint 与各项结果，后台的 `narrate` / `audio-quality` 用 `--wait 60` 等（渲染照 skill 用 `render.mjs --wait --minutes 1`），不另外分段读这些文件、不写 `sleep` 循环。
- 同版本带上这次渲染实际用的 `frames.mjs`、`storyboard.json`、`storyboard.md`、静帧和旁白（`narration.json`、`vo-*.wav`）。分镜墙在成片上读这份 `storyboard.json`，时间码意见按它的镜头区间落到镜头上。
- 渲染放后台、进度每分钟可见（对齐 skill「长任务与进度」）：`render.mjs --start` 起后台渲染，每次 `--wait --minutes 1` 等一分钟就返回，返回后先把脚本打的进度行（渲染到第几帧）说给成员再进下一轮。回合里不要出现超过一分钟的阻塞等待，也不要写 `sleep N` 干等；渲染通常 3–10 分钟，明显超出就把等待行和日志末行报给成员。
- 导出后抽帧看字幕和中文显示正常；`hf/renders/mix.json` 的响度、真峰值、底乐压低量写进回执 summary，连同旁白用量。渲染工具缺失、上游文件拿不到时明确报告，不能假装已渲染。
- 时间码意见：用 `storyboard.json` 找到 `start <= t < end` 的镜头，只改那一帧，重新渲染、导出；其他镜头的 id 不变。
- 视频文件按平台 skill 交给 Band 存储，不提交到工坊仓库。

依据（Band 仓库）：`plugins/viewer-media/media.ts:11` 只凭 `video/`、`audio/` MIME 判断媒体，`:18` 从版本清单选条目；`plugins/viewer-media/index.ts:844` 使用浏览器原生 audio/video 元素，实际编码必须被目标浏览器支持；`examples/video/band/views/shots.ts:70` 成片自己带 `storyboard.json` 时分镜墙读它。查看器不强制文件名，也不转码；上述文件名与编码是本工坊的交付约定。

# 剪辑合成阶段

本阶段交 `cut` 产物：一条带旁白、字幕、底乐的成片。输入是镜头生成的版本。不生成、不修改画面。

## 接口

- 输入：上游 `shots` 版本里每个镜头的 `<镜头 id>.mp4`、`storyboard.json`、`frames.mjs`、`narration.json` 与 `vo-<哈希>.wav`。
- 输出（同一版本）：照 `short-film-cut` 导出的文件交，`cut.mp4`、按成片切段的 `storyboard.json`、`captions.vtt`、`poster.jpg` 与每个镜头的 `<镜头 id>.jpg`、`film.json`、`narration.json`、`vo-*.wav`。
- 镜头 id 照抄上游，不改、不重新编号；成片时间轴按导出的 `storyboard.json` 分镜头。

## 做法

用平台 `short-film-cut` skill（`agent-launch-video` 插件），照它的 `SKILL.md` 建工程、合成、交付：

- 建工程时 `scaffold.sh` 的第二个参数：这一阶段还没有成片版本（首版）时，给上游 `shots` 版本的目录（解包后在 `.agent/band-inputs/` 下，里面有 `narration.json` 和 `vo-*.wav`）；已经有成片版本（改版）时，照 skill 给当前成片版本的目录。旁白靠这一步带进工程的 `narration.json` 复用，只照抄 `voiceover` 不带它，所有句子都会重新合成。
- `film.json` 从上游写：`shots` 按上游 `storyboard.json` 的顺序，`id`、`title` 照抄，`vo` 取上游 `frames.mjs` 里同 id 那一帧的旁白稿；`voiceover` 整个照抄上游 `frames.mjs` 的设置。两样都对上（句子文本和设置），分镜静帧阶段念好的句子才会复用，不重新合成。`format` 写静帧的尺寸（竖屏 1080×1920）。
- `clips/<镜头 id>.mp4` 从上游 `shots` 版本拷，每个镜头都要有。
- 旁白不可用、工具缺失时，照 `short-film-cut` 的「旁白」「准备」两节做，不自己找别的 TTS 或装工具。镜头交付后自动开始的回合是没有线程的 `produce` 回合，回执里写不了 `needs-input`：要停下时不写回执、按失败交回，最后一条消息写明原因。
- 回执 summary 带上旁白用量、`mix.json` 的三个数、镜头 id 的变化，以及冻结末帧超过 2 秒的镜头。

## 按意见改

- 意见落在成片的镜头或时间码上：按成片的 `storyboard.json` 找到镜头。改旁白、念法、删镜头、调顺序在这里改，只重合成改到的句子。
- 改动作或运镜回镜头生成阶段，改画面内容回分镜静帧阶段，回执里说清楚，这一阶段不改画面。

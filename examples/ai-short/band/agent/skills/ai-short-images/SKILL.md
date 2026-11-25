---
name: ai-short-images
description: 角色与风格、分镜静帧两个阶段一次出多张图时用：同时跑几张 band-media 的出图，按 5xx / 429 的规则停或补。
---

# 并发出图

一个镜头（或角色）一张图时，不要自己写循环逐张调 `media.py image`：一张要 20–30 秒，逐张串行八个镜头要三四分钟。用本 skill 的脚本同时跑几张：

```bash
export MEDIA_SKILL=<band-media skill 目录>   # 照 band-media 的 SKILL.md
export MEDIA_PY=$(python3 "$MEDIA_SKILL/scripts/setup.py" image) || exit 1
export MEDIA_WORK=$(mktemp -d /tmp/band-media-work-XXXXXX)   # 本回合只建一次，记下路径，后面的调用都用它
# 每张图的提示词写成 $MEDIA_WORK/p-<id>.txt（UTF-8），id 用镜头 id 或角色 id；在项目根下跑
node .agent/workshop/skills/ai-short-images/scripts/gen-images.mjs --aspect 9:16 --work "$MEDIA_WORK" 01-window 02-door 03-rain
```

- 本回合所有出图都用同一个 `--work` 目录：每次 Bash 调用是新 shell，别再 `mktemp` 一个新的，直接写上次记下的路径。5xx 的连续数和已出的图都在这个目录里。
- 图写到 `$MEDIA_WORK/<id>.jpg`，开跑前会先删掉同名旧图。失败的那张不会留下旧图，也就不会被误打包。
- `--jobs` 缺省 3，最多 4。出图花的是项目成员自己的模型额度，不要调高去赶时间。
- 8 张约三轮，一分半上下。Bash 调用把 `timeout` 设到 600000；超过 12 张就分两次跑。
- 只给要出的 id：按意见只改一个镜头，就只传那一个 id，别的镜头不重出。

## 输出与退出码

每张跑完打一行：`OK <id> <秒>s <media.py 打出的 JSON（实际宽高）>`、`FAIL <id> <状态码> <原因>`、`SKIP <id>`。最后一行是 JSON 汇总（`ok`、`failed`、`skipped`、`fiveXX`、`stopped`、`seconds`）。

| 退出码 | 意思 | 怎么办 |
| --- | --- | --- |
| 0 | 全部出好 | 往下做 |
| 3 | 按完成顺序连续 2 张 5xx（中间有一张成功就清零；同一个 `--work` 目录跨多次调用接着数，记在目录里的 `.5xx-count`），没开始的记 `SKIP`，已在跑的跑完为止，它们即使成功也不解除停止；已到 2 次再调用就一张不发 | 按阶段说明里「出图连续 2 次 5xx 就停下」那一条交回，不再重跑 |
| 1 | 有失败（4xx、超时、画幅不对）或 429 补跑后仍失败 | 按 band-media 的报错处理，只对失败的 id 处理，别的不重出 |
| 2 | 参数或提示词文件不对，一张都没出 | 改好再跑 |

429（限流）的图会在别的跑完后逐张再试一次，不用自己重试。

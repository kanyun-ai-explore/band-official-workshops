---
name: video-status
description: 视频工坊分镜、成片阶段的开工与查状态命令：一次准备好工程（能复用就复用，不能就从版本恢复），一次打出帧表、旁白时长与回读、lint、静帧判读、音频质检和后台任务。
---

# 视频工程状态

一条命令代替回合里一次次 `sed` / `head` / `grep` / `tail` / `ps`：

```bash
node .agent/workshop/skills/video-status/scripts/status.mjs [--from <frames.mjs>|--from none] [--wait <秒>] [--no-lint]
```

在项目根（`/workspace`）跑，工程目录缺省 `~/video`（和 `launch-video` skill 一样），别的目录加 `--project <目录>`。

- **开工第一条**带 `--from`：给本阶段说明指定的版本里的 `frames.mjs`。工程里的 `frames.mjs` 和它一样就原样复用，不重搭；工程不在或不一样（会话换了新沙箱、上一回合没交），就调 `launch-video` 的 `scaffold.sh` 从它恢复，同目录的旁白 wav、转写缓存、镜头候选一起带上，没改的句子不重合成。原来那份 `frames.mjs` 挪成 `frames.mjs.before-restore-<时间>`，不丢。恢复的那一次只报恢复结果，不打帧表和各项结果（`hf/` 里还是恢复前的旧东西），先 build 再看。第一次出分镜、还没有任何版本时用 `--from none`。之后不要再自己跑 `scaffold.sh`。
- **改完一轮**（build、旁白、静帧之后）不带 `--from` 再跑一次，看帧表和各项结果，不另外读 `hf/frames.json`、`vo/narration.json`、`hf/boards/check.json`、`hf/renders/*.json`，也不用 `build-frames.mjs | tail`、`hfx.sh lint | tail` 再看一遍。
- **后台有东西在跑**（`narrate`、`audio-quality`、`prepare-asr`、`stills`）：`--wait 60` 等它结束再打状态，最多 60 秒；还没完就把它打的那行说给成员，再调一次。不写 `sleep`、`until kill -0` 循环，也不 `tail` 日志。渲染照 `launch-video` 用 `render.mjs --wait --minutes 1`。

打出的内容：

| 段 | 读的是 | 说明 |
| --- | --- | --- |
| 工程 | `frames.mjs` | 复用、恢复还是新建 |
| 后台 | 进程表 | 本工程里在跑的长任务 |
| build | `hf/build.json` | 是最新的，还是 `frames.mjs` / 旁白在 build 之后改过 |
| 帧表 | `hf/frames.json`、`vo/narration.json` | 每帧 id、标题、开始、时长、静帧时刻、旁白句数与秒数 |
| 旁白 | `vo/narration.json`、`vo/usage.json` | 句数、总秒数、念法、回读对不上的句子（原文和听成什么）、本次合成用量 |
| 音频质检 | `hf/renders/*.json` | 英文原词、动作对词、成片回读过没过 |
| 静帧判读 | `hf/boards/check.json` | 第几轮、问题清单、下一步 |
| lint | `hfx.sh lint` | 退出码和结果行 |

某个文件不在就打「还没跑」，接着往下；退出码恒为 0，只有恢复工程失败时是 1（照它打的原因报）。

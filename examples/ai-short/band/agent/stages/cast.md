# 角色与风格阶段

本阶段交 `cast` 产物：`cast.json` 和它引用的真实图片。不建视频工程，不渲染，不用 `launch-video`。

输入是已批准的剧本 `script.md`。为剧本里每个出场角色出一张设定图，再出一张风格参考图，定下后面分镜静帧的画风、配色和角色长相。

## 出图

按剧本的画幅显式传 `--aspect`（竖屏 `9:16`），环境照平台 `band-media` 的 `SKILL.md`。先把每个角色和风格参考的提示词都写成 `$MEDIA_WORK/p-<id>.txt`，再用工坊 skill `ai-short-images` 的脚本一次同时出（不要逐张串行调 `media.py image`）：

```bash
node .agent/workshop/skills/ai-short-images/scripts/gen-images.mjs --aspect 9:16 --work "$MEDIA_WORK" lin laozhou style
```

- 角色提示词写清外形、服装、发型、年龄感和剧本写的风格，同一个角色在后面的静帧里要能认出来。
- 风格参考图画一个剧本里的场景，不放角色，提示词写画风、配色、光线。
- 每张图的提示词原文写进 `cast.json` 对应项的 `fields.提示词`，分镜静帧阶段照抄外形和风格描述，保持一致。

## 交付形状

```json
{"entityType":"character","items":[
  {"id":"lin","title":"小林","summary":"三年级，好动","image":"lin.jpg","fields":{"服装":"黄色卫衣","提示词":"……"}},
  {"id":"style","title":"风格参考","summary":"暖色水彩绘本","image":"style.jpg","fields":{"提示词":"……"}}
]}
```

- `items[].id` 唯一、跨版本稳定；风格参考固定用 `style`。`image` 指向同一版本里的图片文件。
- 出图失败（脚本退出非零）不拿旧图或占位图交付；退出码怎么处理见 `ai-short-images` 的 `SKILL.md`，失败的报告照 `band-media`。按意见只重出某个角色时，只传那一个 id。

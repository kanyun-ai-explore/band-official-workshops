---
name: teaching-tool-pack
description: 教具包的格式、宿主协议运行时与交付前自检。制作阶段写教具、改教具时读它。
---

# 教具包

这里是做教具包时要守的契约要点。

## 从模板开始，不从零写

`template/pack/` 是一个能通过自检的最小教具包（一个数字、两条指令、两个示例）。制作阶段第一条命令就把它拷成产物目录并跑一次自检（命令见阶段说明 `stages/build.md`），再照教学设计改：`manifest.json`、`config.schema.json`、`examples/`、`actions.yaml`、`使用手册.md`，以及 `index.html` 最后一个 `<script>` 里的教具代码（前一个 `<script>` 是运行时，原样不动，用 `scripts/assemble.mjs` 换教具代码，别整份重写 `index.html`）。先改出能跑的样子就跑自检，再一轮轮补。

## 包里有什么（包根只放这些）

```
manifest.json                  元信息（格式见下）
index.html                     运行体：单独打开能用，讲宿主协议
config.schema.json             配置的 JSON Schema
examples/<场景>/config.json    换题示例，至少两个，目录里只放 config.json
actions.yaml                   状态与指令
使用手册.md                     写给 AI 和备课的人
assets/**                      可选：图片、字体，用相对路径引用
```

`manifest.json`：

```json
{
  "format": "band-teaching-tool", "formatVersion": 1,
  "id": "kebab-case-id", "name": "中文名", "version": "1.0.0", "description": "一句话",
  "entry": "index.html", "configSchema": "config.schema.json", "actions": "actions.yaml", "manual": "使用手册.md",
  "examples": [{ "id": "场景-id", "title": "场景名", "config": "examples/场景-id/config.json" }],
  "defaultExample": "场景-id",
  "display": { "width": 1280, "height": 720, "fit": "scale", "targets": ["projector", "tablet", "phone"] }
}
```

`fit: scale` 按设计尺寸等比缩放；手机上也要能用就写 `responsive` 并自己适应宽高。`targets` 至少有 `projector`。

## index.html

- 一个文件能双击打开：样式、脚本内联；不引外部 CDN、字体、接口；不用 `type="module"`、`fetch` 读包里的文件；不用 `localStorage`、`alert`。
- 不设 CSP `<meta>`，不用 `document.write`，画面画在 `<main id="tool-root">` 里。
- 第一个 `<script>` 是协议运行体（`template/tool-runtime.js`），模板里已经内联好了，**不要自己输出它**；教具代码写进单独的 `.js` 文件，用 `node <本 skill 目录>/scripts/assemble.mjs <教具包目录> --tool <文件> [--style <css 文件>] [--title <名字>]` 换进最后一个 `<script>`（改一次跑一次）。教具代码是：

```js
BandTool.create({
  id, version, defaultExample,
  defaultConfig: { /* 和 examples/<defaultExample>/config.json 完全一样 */ },
  actions: [ /* actions.yaml 的 instructions，只要 name 与 params */ ],
  validateConfig(config) { return null; /* 不合法返回原因 */ },
  initialState(config) { return { /* 键 = actions.yaml 的 state.variables */ }; },
  render(root, config, state, tool) { /* 画首屏；可评论的元素带 data-tool-id */ },
  available(state) { return { 指令名: true /* 当前能不能用 */ }; },
  run: {
    指令名(args, state, tool) {
      if (/* 不满足前置条件 */) throw tool.fail("声明过的错误码", "给人看的原因");
      // 改画面（有动画就返回 Promise，动画播完再 resolve），再 tool.set({ ... })
    },
  },
});
```

- 学生直接在画面上操作（点、拖）引起的状态变化：`tool.set(patch, "interaction")`。
- 指令里有动画：返回 Promise，播完再 resolve；单条指令 10 秒内结束。
- 可评论的东西（每个图形、标签、按钮、提示区）都带 `data-tool-id`，页面内不重复，换题后同一个东西 id 不变。

## actions.yaml

```yaml
state:
  description: 一句话
  variables:
    - { name: placed, type: array, description: …, initial: [] }   # string|number|integer|boolean|array|object
instructions:
  - name: place_triangle          # snake_case
    description: 执行后会发生什么
    params:
      - { name: piece, type: integer, required: true, description: …, minimum: 1, maximum: 4, default: 1 }
      # 类型 string|number|integer|boolean|enum|json；enum 要带 enum: [..]；必填参数尽量写 default（自检按它调用）
    preconditions: [这块还没放]     # 写给人和 AI 看；运行时由 available() 判
    postconditions: [placed 增加这块]
    reachable: [place_triangle, reset]   # 做完这条通常接着用哪些，给 AI 编排用
    errors:                           # 有前置条件就至少一条；code 用 UPPER_SNAKE
      - { code: PIECE_ALREADY_PLACED, condition: 这块已经放过, message: 这块已经放好了 }
```

`errors[].code` 不能用 `UNKNOWN_ACTION`、`INVALID_ARGS`、`NOT_READY`、`INVALID_CONFIG`、`RUNTIME`（协议保留）。

## config.schema.json

JSON Schema 2020-12，顶层 `type: object` 且 `additionalProperties: false`；只用 `type`、`properties`、`required`、`items`、`enum`、`const`、`minimum`、`maximum`、`minLength`、`maxLength`、`minItems`、`maxItems`、`additionalProperties`、`title`、`description`、`default`。

## 交付前自检

```bash
node <本 skill 目录>/scripts/check.mjs <教具包目录> --shots /tmp/shots
```

**不用读 `check.mjs` 的源码**：它查的就是下面这十条，不通过时逐条写出哪个文件、哪条指令、哪个示例。

1. 包根文件齐；`manifest.json`、`actions.yaml`、`config.schema.json` 的格式对（报错指出字段）。
2. 每个 `examples/<场景>/config.json` 过 `config.schema.json`。
3. 不发 `init` 时 1 秒后自己用 `defaultConfig` 启动，初始状态要和默认示例 `init` 后一样（所以 `defaultConfig` 照抄默认示例）；对每个示例发 `init`，5 秒内 `ready`，状态的键等于 `actions.yaml` 的 `state.variables`。
4. 每个示例下，按 `available` 把每条指令用参数的 `default` 执行一次，10 秒内回结果。**怎么走**：每个示例从 `ready` 起只走一遍，每一步执行 `available` 里排在最前、这个示例里还没执行过的那条，没有可执行的就结束；`available` 的顺序就是教具代码 `actions` 数组的顺序。所以指令按课堂流程的先后排，会让别的指令变得不可用的那条（「不平均分」「清空」「重置」这类分支或收尾）排在后面。没写 `default` 的参数取：`enum` 第一项、数字取 `minimum`（没写取 0，`maximum` 小于 0 时取 `maximum`）、布尔 `false`、字符串空串、`json` 取 `{}`。
5. 不能用的指令回它在 `actions.yaml` 里声明过的错误码，状态不变。自检每走到一个新状态，就把此刻 `available` 给 `false` 的指令各试一次（用同样的参数）。
6. 声明过的每个错误码，走完所有示例后至少回过一次（用不到的就别声明）。要回某个码，就得有示例走到这条指令不可用、`run` 里正好 `tool.fail` 这个码的状态。
7. 每条指令至少在一个示例里能走到。报「走不到」时自检会打出每个示例实际走的顺序，照它调 `actions` 的顺序或 `available` 的条件。
8. 页面里有带 `data-tool-id` 的元素，且不重复。
9. 控制台没有报错、没有网络请求；`index.html` 没有 CSP `<meta>`。
10. 画面检查（每个示例的每个状态，等动画播完再量；有限动画 10 秒内没播完判失败，一直循环的装饰动画写成 `infinite`）：看得见的东西不超出 `manifest.display` 的画面；文字不被别的东西盖住；文字对比度够（≥ 4.5:1，24px 以上或 18.66px 以上粗体 ≥ 3:1）。不量的：看不见的（隐藏、透明度接近 0、被 `overflow: hidden` 的容器裁掉的部分；整页的 `overflow: hidden` 不算，出了画面照报）、禁用按钮上的字、SVG 里的文字、铺了背景图的地方。

输出「通过」才交付；「不通过」按报错一条条改，改一轮跑一次。退出码 2 是环境问题（缺 Chromium 或依赖），不要自己装，回执写 `needs-input`。

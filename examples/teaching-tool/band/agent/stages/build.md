# 制作阶段

输入是批准过的 `教学设计.md`（`needs: design:design`）。交教具包（产物 `tool`），格式照工坊 skill `teaching-tool-pack` 的 `SKILL.md`。**先跑起来再补全**：第一次调工具就要有能跑、能过自检的东西，再一轮轮改成教学设计要的样子。

1. **第一条命令**（在项目根跑，原样复制）：把最小教具包模板拷成本阶段产物，立刻跑一次自检。

   ```bash
   S=.agent/workshop/skills/teaching-tool-pack; T=.agent/band-outputs/tool/main
   [ -e "$T" ] || { mkdir -p "$(dirname "$T")" && cp -R "$S/template/pack" "$T"; }; node "$S/scripts/check.mjs" "$T"
   ```

   第一次制作时它输出「通过：2 个示例、2 条指令」。目录已经在（被打回后重做）就不拷，只跑自检。
   **要读的只有三份**：本阶段说明、`教学设计.md`、`SKILL.md`。包的格式、教具代码的写法、自检查什么都在 `SKILL.md` 里；`schemas/`、`template/tool-runtime.js`、模板 `index.html`、`scripts/` 下的源码都不用读（prod 实测：读检查器源码、在思考里推遍历规则，一个回合多花 2–5 分钟）。
2. **先改骨架**：`manifest.json`（id、名字、两个示例）、`config.schema.json` 与两个示例的配置、`actions.yaml` 先放一两条最简单的指令，再用「改 index.html 的办法」（下一节）先画出首屏主要的东西。骨架照教学设计第 4、5 节直接写文件，`manifest.json`、`config.schema.json`、两个示例、`actions.yaml` 在同一步一起写；不在思考里先把整个教具打一遍草稿。指令在 `actions.yaml` 和教具代码 `actions` 数组里都按教学设计第 5 节的顺序排（自检按这个顺序走，见 `SKILL.md`「交付前自检」第 4 条）。改完马上跑一次自检。第二个示例先只改一两个数也行，但别把触发错误码的边界改没（比如模板里 `near-max` 要能数到最大，`AT_MAX` 才走得到）。
3. **一轮轮补**：按教学设计第 3–5 节补齐画面、指令、错误码和示例；每补一轮跑一次自检，按报错一条条改，跑完说一句进度（过了没有、还差什么），别让成员几分钟看不到动静。自检查什么见 `SKILL.md`「交付前自检」那张清单，**不用去读 `check.mjs` 源码**。最后一轮加 `--shots /tmp/shots`，看一两张截图确认画面对：**只看这一轮，发现的问题最多再改一轮**，改完自检通过就交，不反复调细节（切角、间距这类手算留给老师的意见）。
4. 写 `使用手册.md`（写给 AI 老师和备课的人：状态是什么、一节课里指令怎么编排）。
5. 自检「通过」那一行原样写进回执。自检要的 Chromium 和依赖在 `band-tool` 环境里；**自检报「缺依赖」「找不到 Chromium」或退出码 2 时是环境问题，不是教具包的问题**：不要 `npm install`、不要下载浏览器、不要换目录或参数反复试——环境是平台给的，本回合装不上。立刻结束回合，回执写 `needs-input`，把自检报错原话抄上、说明缺什么，等平台修好环境后重跑这一步。
6. 被打回时只改意见涉及的地方；意见挂在画面元素上的按 `data-tool-id` 找，挂在指令上的按指令名找。改完重跑自检。

## 改 index.html 的办法（控制耗时的关键）

模型的输出速度是这一步的瓶颈：输出越多越慢（prod 实测整份 `index.html` 一次 1.8 万 token、要 5 分钟，重打两次就超时）。所以：

- **协议运行体（`index.html` 第一个 `<script>`，约 200 行）永远不要自己输出**，它不用改。
- 教具代码写进单独的文件（只写 JS，不带 `<script>` 标签），样式写进单独的 CSS 文件，再用脚本换进 `index.html`（可重复跑，改哪份重跑哪份）：

  ```bash
  S=.agent/workshop/skills/teaching-tool-pack; T=.agent/band-outputs/tool/main
  node "$S/scripts/assemble.mjs" "$T" --tool /tmp/tool.js
  ```

  **每次 Bash 调用都是新 shell，变量带不过来**：每条用到 `$S`、`$T` 的命令都自己带上第一行赋值。参数按需加，没有的文件不要传：写好样式再加 `--style /tmp/style.css`，要改页面标题再加 `--title "教具名字"`（换成真名字）。

- 改一处小地方（改个数、修个判断）用 `python3`/`sed` 对 `/tmp/tool.js` 局部替换后重跑 `assemble.mjs`，**不整份重写**；被打回重做时 `/tmp` 里的文件已不在，先从产物 `index.html` 最后一个 `<script>` 里 `sed -n` 摘出来再改。
- 一次输出控制在 4000 token 左右：`tool.js` 太长就先写画面（`render`），自检通过再补指令（`run`、`available`）。

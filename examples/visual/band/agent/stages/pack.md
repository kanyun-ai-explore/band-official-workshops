# 导出阶段

输入是定稿的 `visual`（`needs: refine:visual`）和 `brief`。成品类型取定稿 `index.html` 的 `<head>` 里 `<meta name="band-kind" content="…">`（用户中途换过类型也以它为准）；没有这一行才退回 `brief` 里 `form.json` 的 `kind`，回执里写明是退回读的。产出一份 `asset` 产物，所有导出文件放进同一个版本。用 `band-export` skill，先读它的「准备」与「命令」。

## 导出什么

| 成品类型（`kind`） | 交付文件 |
|---|---|
| `ppt` PPT | `slides.pptx` + `slides.pdf` + `slides.png`（首页预览，1280×720） |
| `poster` 海报 | `poster.png` + `poster.pdf` |
| `infographic` 信息图 | `infographic.png` + `infographic.pdf` |

文件直接放在 `asset` 产物目录下，不建子目录，文件名照上表。

## 怎么导

- **PDF / PNG**：对定稿的 `index.html` 跑 `export.py pdf` / `export.py png`。尺寸照 `visual-layouts` 模板里该类型的页面尺寸（PPT 模板页面 1280×720，导出首页预览 PNG 时传 `--width 1280 --height 720`；海报 900×1200，PNG 传 `--width 900 --height 1200`；信息图宽 800，高度按稿子实际高度，与模板里 `@page` 的高度一致）；PDF 页数要和稿子页数一致，纸张大小来自稿子里的 `@page`，不要另传。
- **PPTX**：不截图。先从 `index.html` 里的文字节点整理出 `deck.json`（每页标题、要点、讲稿），再跑 `export.py pptx`。`deck.json` 是中间文件，放工作区外，不进交付目录。要点与标题的文字逐字取自定稿，不改写、不增删。页面里的图是内联图形时，PPTX 里省略并在回执里写明。
- 沙箱以 root 运行时 Chromium 会拒绝启动（报 `Running as root without --no-sandbox is not supported`）：这时在导出命令前加 `BAND_EXPORT_NO_SANDBOX=1`（沙箱本身已隔离）；非 root 不要设。
- 每次导出加 `--timing-file`，把耗时（秒、字节数）写进回执。

## 自查与失败

- 导出后打开每个文件确认非空、页数符合；PNG 看一眼有没有文字溢出或空白。
- 沙箱里没有浏览器、缺 python-pptx 或脚本失败：只报告，不重试，不换镜像源，不用别的办法凑文件；回执写「没导出什么、为什么、需要人做什么」，只交已成功的那几个文件。
- 导出不改内容。发现定稿有问题（错字、溢出）也只在回执里指出，让主理在定稿阶段改。

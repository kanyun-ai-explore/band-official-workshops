---
name: web-page-template
description: 做网页阶段从头出页面（第一版或整页重做）时用：页面骨架与公共样式由脚本生成，你只写 <body> 里的内容区，一条命令写出页面并自查。
---

# 页面骨架：只写内容区

`<head>`、公共样式、配色、窄屏适配都在骨架里，你不用再写，也不用先读 `base.css`。一条命令出页面，内容区用 heredoc 传进去：

```bash
python3 .agent/workshop/skills/web-page-template/scripts/build.py \
  --out .agent/band-outputs/<type>/<key>/index.html --title "浏览器标签上的标题" \
  --primary "#2b59c3" --accent "#e8833a" <<'EOF'
<header class="hero">…</header>
<main>…</main>
<footer class="site">…</footer>
EOF
```

- `--out` 写交付位置（开工信息里给的 `page` 那一份）；多页时每页跑一次，`--out` 换成 `about.html` 这类文件名。
- `--primary` 主色、`--accent` 强调色（按钮、价格）按页面主题选，都写 `#rrggbb`；不给就用缺省的蓝和橙。
- 脚本会自查：图片、脚本、样式、字体、内嵌页要从外网取，或留了「【待补】」这类占位，就不写文件，打出哪一行不过，改好内容区重跑。给人点的链接（`<a href="https://…">` 报名、地图、公众号）照常放行。通过时打一行摘要，**不用再另写检查命令、不用回读页面**。
- 本页特有的少量样式写在内容区开头的一个 `<style>` 里（脚本挪进 `<head>`）；一般用不到，先用下面现成的块。小交互可以在内容区末尾写 `<script>`。

## 现成的块

每块都是 `<… class="…"><div class="wrap">…</div></…>`，`.wrap` 负责居中与两侧留白。

| 块 | 写法 |
|---|---|
| 首屏 | `header.hero` > `.wrap` > `span.eyebrow`（可选）+ `h1` + `p.lead` + `.actions`（`a.btn`、`a.btn.ghost`）；`header.hero.dark` 用主色铺底 |
| 内容段 | `section.section` > `.wrap` > `h2` + `p.section-lead` + 内容；`section.section.alt` 浅灰底，相邻两段交替用 |
| 卡片 | `.grid`（或 `.grid.two`）> `article.card` > 可选 `.icon`（放内联 SVG）+ `h3` + `p` + `p.meta` / `p.price` |
| 信息清单 | `dl.info` > `div` > `dt` + `dd`（时间、地点、对象、费用） |
| 步骤 | `ol.steps` > `li` > `h3` + `p`，自动编号 |
| 数字条 | `.stats` > `.stat` > `.num` + `.label` |
| 引言 | `blockquote.quote` > `p` + `cite` |
| 问答 | `.faq` > `details` > `summary` + `p` |
| 标签、小字 | `span.tag`；示例说明用 `span.note`（「（示例，可在对话里告诉我要改）」） |
| 行动条 | `section.cta` > `.wrap` > `h2` + `p` + `.actions` |
| 表单（只画样子） | `form.form` > `label`（文字 + `input` / `select` / `textarea`）+ `button.btn` |
| 页脚 | `footer.site` > `.wrap` > `p` |

## 按意见改

已有版本按意见改时，直接用 `Edit` 改交付位置的那份页面（它已经是完整页面），不要重跑脚本整页重写；改完可以跑一次 `python3 .agent/workshop/skills/web-page-template/scripts/build.py --check <页面路径>` 自查。

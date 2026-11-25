# 机审阶段

读 `source` 里的 `form.json` 和 `manuscript.md`，按稿子类型（见 instructions.md 的表和 工坊 skill `content-review-variants` 里的 `<variant>.md`）出一份问题清单，写成 `findings` 产物里的 `findings.md`。

开工后在同一步一起发：读 `manuscript.md`（开工信息里已经打出全文的就不再读），和 `python3 .agent/workshop/skills/content-review-variants/scripts/rules.py`（按 `form.json` 打出稿名、类型与本变体的审校要点）。这两样读完就开始写清单，不再逐个文件去读 `form.json`、变体 `SKILL.md` 和 `<variant>.md`。

格式：开头一句总评（几处问题、哪一类最多）；然后按四类分节：**错别字**、**口径**、**事实**、**缺失项**。每条一行：

- 引用原文里那几个字（原样、不改写），一句说明，一句建议改法。
- 事实类拿不准的写「待核实」，不替审校下结论。
- 缺失项写缺哪一节、放在哪里合适。

规则：

- 第一个回合就要有清单。稿子没问题也要写「检查了哪几类、未发现问题」，不交空文件。
- 每类最多列 20 条，多了写「另有 N 处同类」。
- 不改稿子，只出清单；改稿在下一阶段。
- 面板里「审校清单」会按同一套规则即时扫原文，你的清单是它的补充：重点放它扫不到的口径、事实和缺失项。

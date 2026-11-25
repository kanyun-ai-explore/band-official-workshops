---
name: content-review-variants
description: 审校一份稿子前读：按稿子类型（form.json 的 variant）读同目录下对应的变体说明，教案 lesson-plan、说明书 manual、小读物 reader、试卷教研 exam。
---

# 内容审校：按稿子类型的补充说明

`source` 产物里 `form.json` 的 `variant` 是几，就读同目录下的 `<variant>.md`：

- `lesson-plan.md`：教案
- `manual.md`：说明书
- `reader.md`：小读物
- `exam.md`：试卷教研

它比 `instructions.md` 里的表写得细，机审和改稿都要照它。读不到对应文件时，只按 `instructions.md` 的表审，并在回执里说明。

不用先读 `form.json` 再找文件：跑 `python3 .agent/workshop/skills/content-review-variants/scripts/rules.py`，它按 `form.json` 的 `variant` 直接打出对应那份说明（连同稿名与类型），和读稿子放在同一步发出。

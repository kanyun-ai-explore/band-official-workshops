---
name: analysis-report-kit
description: 分析阶段写 report.html 时用：页面结构、样式、指标卡与 SVG 折线 / 柱状图由 report_kit.py 生成，你只写取数、结论与图表配置，脚本一般 30–60 行。
---

# 报告骨架：只写分析，不写页面

`scripts/report_kit.py` 已经有分析报告的整页样式、五段结构（结论 → 关键指标 → 图表 → 原因与建议 → 口径与数据）、指标卡和图。不要先读它的源码，按下面的接口写一个短脚本（放在交付目录外，例如 `.agent/build_report.py`），一次写完、跑一次：

```python
import sys; sys.dont_write_bytecode = True; sys.path.insert(0, ".agent/workshop/skills/analysis-report-kit/scripts")
from report_kit import Report, load, total, pct, fmt, fmt_pct

rows = load(".agent/band-inputs/query/data/main/snapshot.csv")      # 数字列自动转成数
by_month = total(rows, "month", "revenue")                           # {月份: 合计}，按键排序
east = total(rows, "month", "revenue", where=lambda r: r["region"] == "华东")
months = list(by_month)

r = Report("分析主题", question="想回答的问题", demo=True)           # 演示数据 demo=True，页首自动注明
r.conclusion("近 12 个月营收整体变化", fmt_pct(pct(by_month[months[-1]], by_month[months[0]])))  # 最多 3 条
r.kpi("最近一月营收", fmt(by_month[months[-1]], " 元"), pct(by_month[months[-1]], by_month[months[-2]]), "环比")
r.line("营收逐月走低", months, {"合计": by_month, "华东": east}, " 元")  # 系列传 {标签: 值}，缺月份不错位；标题写结论
reg = total(rows, "region", "revenue", where=lambda r: r["month"] == months[-1])
names = sorted(reg, key=reg.get, reverse=True)
r.bar("最近一月华东贡献最多", names, [reg[k] for k in names], " 元", highlight=0)
r.reasons(["数据支持的原因"], guesses=["推测的原因，页面上自动标「推测」"], actions=["下一步动作"])
r.scope("口径摘要", "数据来源（上传的 data.csv / 连接器的表与时间）", ["局限：样本、缺失"])
r.write(".agent/band-outputs/report/main/report.html")                # 自查通过才写，打一行摘要
```

接口：

| 函数 | 作用 |
|---|---|
| `load(path)` | 读 csv 成字典列表，数字列转成数 |
| `total(rows, by, value, where=None, agg="sum")` | 分组汇总，`by` 可给列名列表，`agg` 取 `sum` / `mean` / `count` / `max` / `min` |
| `pct(new, old)`、`fmt(v, unit)`、`fmt_pct(v)`、`arrow(v)` | 变化率、千分位、带符号百分比、↑↓ 箭头 |
| `Report.line(title, labels, {系列: {标签: 值}}, unit)` | 折线看趋势，系列按标签对齐（缺的留空断开），多系列自动出图例 |
| `Report.bar(title, labels, values, unit, highlight=下标)` | 横向柱状看对比，负值从零线向左画，`highlight` 点名的那根换暖色 |

- 每个数字都从 `snapshot.csv` 算出来，不在脚本里手填算好的数；配色、涨跌箭头、无外网引用这些由骨架保证。
- `write()` 打出的摘要就是自查结果，不用再 grep 页面、不用回读。

## 按意见改

脚本不跨回合保留。只改措辞的意见，直接用 `Edit` 改 `report.html` 里那几句；要改数字、换图或加图时，按上面的接口重写短脚本整页重出，回执里逐条回应意见。

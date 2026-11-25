"""商业数据分析工坊的报告骨架：页面结构、样式、指标卡和 SVG 图都在这里，模型只写取数与结论。

在自己的小脚本里这样用（只用标准库）：

    import sys; sys.dont_write_bytecode = True; sys.path.insert(0, ".agent/workshop/skills/analysis-report-kit/scripts")
    from report_kit import Report, load, total, pct, fmt
    rows = load(".agent/band-inputs/query/data/main/snapshot.csv")
    r = Report("主题", question="想回答的问题", demo=True)
    ...
    r.write(".agent/band-outputs/report/main/report.html")

页面固定五段：结论 → 关键指标 → 图表 → 原因与建议 → 口径与数据。write() 自查后才写文件。
"""
from __future__ import annotations

import csv
import html
import math
import os
import re
from typing import Callable, Iterable, Sequence

PALETTE = ["#2f5d8a", "#7a93ad", "#c08a3e", "#5c6b7a", "#9fb4c7", "#8a6d9e"]  # 灰蓝为主，一个暖色作对比，不用红绿


# ---------- 取数 ----------

def _num(v: str):
    s = v.strip().replace(",", "")
    if re.fullmatch(r"-?\d+", s):
        return int(s)
    if re.fullmatch(r"-?\d*\.\d+(?:[eE]-?\d+)?|-?\d+[eE]-?\d+", s):
        return float(s)
    return v.strip()


def load(path: str) -> list[dict]:
    """读 csv，数字列自动转成数。"""
    with open(path, encoding="utf-8-sig", newline="") as f:
        return [{k.strip(): _num(v or "") for k, v in row.items() if k} for row in csv.DictReader(f)]


def total(rows: Iterable[dict], by: str | Sequence[str], value: str,
          where: Callable[[dict], bool] | None = None, agg: str = "sum") -> dict:
    """按 by 分组汇总 value（sum / mean / count / max / min），按分组键排序返回 {键: 值}。by 给多列时键是元组。"""
    groups: dict = {}
    for r in rows:
        if where and not where(r):
            continue
        k = tuple(r[c] for c in by) if isinstance(by, (list, tuple)) else r[by]
        groups.setdefault(k, []).append(r.get(value, 0))
    fn = {"sum": sum, "count": len, "max": max, "min": min, "mean": lambda xs: sum(xs) / len(xs)}[agg]
    return {k: fn(groups[k]) for k in sorted(groups)}


def pct(new: float, old: float) -> float | None:
    """变化率（0.12 = +12%）；旧值为 0 时返回 None。"""
    return None if not old else (new - old) / old


def fmt(v, unit: str = "", digits: int = 0) -> str:
    """数字加千分位；百分比用 fmt_pct。"""
    if v is None:
        return "—"
    if isinstance(v, float) and digits == 0 and abs(v) < 100 and v != int(v):
        digits = 1
    return f"{v:,.{digits}f}{unit}"


def fmt_pct(v: float | None, digits: int = 1, sign: bool = True) -> str:
    if v is None:
        return "—"
    s = f"{v * 100:+.{digits}f}%" if sign else f"{v * 100:.{digits}f}%"
    return s


def arrow(v: float | None) -> str:
    """涨跌用文字箭头表达，不只靠颜色。"""
    if v is None:
        return ""
    return "↑" if v > 0 else "↓" if v < 0 else "→"


# ---------- 图 ----------

def _e(s) -> str:
    return html.escape(str(s))


def _ticks(lo: float, hi: float, n: int = 4) -> list[float]:
    if hi == lo:  # 整条等值：上下各撑开一成，不出 0.25 宽的密刻度
        pad = abs(lo) * 0.1 or 1
        lo, hi = lo - pad, hi + pad
    raw = (hi - lo) / n
    mag = 10 ** math.floor(math.log10(raw))  # 比值类（0–1）也能取到 0.02、0.05 这样的步长
    step = next(m * mag for m in (1, 2, 2.5, 5, 10) if m * mag >= raw)
    start = (lo // step) * step
    out, v = [], start
    while v <= hi + step * 0.001:
        out.append(round(v, 10))
        v += step
    if out[-1] < hi:
        out.append(out[-1] + step)
    return out


def _short(v: float) -> str:
    a = abs(v)
    if a >= 1e8:
        return f"{v / 1e8:.1f}亿".replace(".0亿", "亿")
    if a >= 1e4:
        return f"{v / 1e4:.1f}万".replace(".0万", "万")
    return f"{v:g}"


def _align(labels: Sequence, series: dict) -> dict[str, list]:
    """系列可以是按标签取值的 dict（缺的标签留空，不错位），也可以是与标签等长的列表。"""
    out = {}
    for name, s in series.items():
        if isinstance(s, dict):
            if s and not any(k in s for k in labels):  # 空 dict（筛选后没有行）照常画成缺口，只拦键整体对错
                raise SystemExit(f"系列「{name}」的键和横轴标签一个都对不上（横轴 {list(labels)[:3]}…，系列 {list(s)[:3]}…）："
                                 "横轴要用 total() 结果里的那些键")
            out[name] = [s.get(k) for k in labels]
        else:
            s = list(s)
            if len(s) != len(labels):
                raise SystemExit(f"系列「{name}」有 {len(s)} 个值、横轴有 {len(labels)} 个标签，对不上："
                                 "传按标签取值的 dict（如 total() 的结果）就不会错位")
            out[name] = s
    return out


def line_svg(labels: Sequence, series: dict, unit: str = "") -> str:
    series = _align(labels, series)
    W, H, L, R, T, B = 640, 280, 56, 32, 16, 40
    vals = [v for s in series.values() for v in s if v is not None]
    lo = min(0, min(vals)) if vals else 0
    ticks = _ticks(lo, max(vals) if vals else 1)
    lo, hi = ticks[0], ticks[-1]
    n = max(len(labels), 2)
    x = lambda i: L + (W - L - R) * i / (n - 1)
    y = lambda v: T + (H - T - B) * (1 - (v - lo) / (hi - lo))
    parts = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="折线图">']
    for t in ticks:
        parts.append(f'<line x1="{L}" x2="{W - R}" y1="{y(t):.1f}" y2="{y(t):.1f}" class="grid"/>'
                     f'<text x="{L - 6}" y="{y(t) + 4:.1f}" text-anchor="end" class="ax">{_e(_short(t))}</text>')
    step = max(1, -(-len(labels) // 6))
    shown = list(range(0, len(labels), step))
    if shown and shown[-1] != len(labels) - 1:  # 末尾一定标，离前一个太近就顶掉前一个，不叠字
        if len(labels) - 1 - shown[-1] < step:
            shown[-1] = len(labels) - 1
        else:
            shown.append(len(labels) - 1)
    for i, lab in enumerate(labels):
        if i in shown:
            parts.append(f'<text x="{x(i):.1f}" y="{H - B + 18}" text-anchor="middle" class="ax">{_e(lab)}</text>')
    for si, (name, s) in enumerate(series.items()):
        c = PALETTE[si % len(PALETTE)]
        run: list[str] = []  # 缺值处断开，不把两侧连成一条
        for i, v in enumerate(list(s) + [None]):
            if v is None:
                if len(run) > 1:
                    parts.append(f'<polyline points="{" ".join(run)}" fill="none" stroke="{c}" stroke-width="2.5" stroke-linejoin="round"/>')
                elif run:
                    parts.append(f'<circle cx="{run[0].split(",")[0]}" cy="{run[0].split(",")[1]}" r="3" fill="{c}"/>')
                run = []
            else:
                run.append(f"{x(i):.1f},{y(v):.1f}")
        last = [(i, v) for i, v in enumerate(s) if v is not None][-1:]
        for i, v in last:
            parts.append(f'<circle cx="{x(i):.1f}" cy="{y(v):.1f}" r="4" fill="{c}"/>'
                         f'<text x="{x(i) - 6:.1f}" y="{y(v) - 10:.1f}" text-anchor="end" class="val">{_e(fmt(v, unit))}</text>')
    parts.append("</svg>")
    legend = "".join(f'<span><i style="background:{PALETTE[i % len(PALETTE)]}"></i>{_e(k)}</span>'
                     for i, k in enumerate(series)) if len(series) > 1 else ""
    return "".join(parts) + (f'<div class="legend">{legend}</div>' if legend else "")


def bar_svg(labels: Sequence, values: Sequence[float], unit: str = "", highlight: int | None = None) -> str:
    """横向柱状图（类目名长也放得下）；highlight 给要点名的那一根的下标。"""
    row, L, R, T = 34, 96, 96, 6
    W, H = 640, T * 2 + row * len(labels)
    if len(values) != len(labels):
        raise SystemExit(f"柱状图有 {len(values)} 个值、{len(labels)} 个标签，对不上")
    nums = [v for v in values if v is not None]
    lo, hi = min(nums + [0]), max(nums + [0])
    span = (hi - lo) or 1
    zero = L + (W - L - R) * (-lo) / span  # 有负值时零点右移，负值向左画
    parts = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="柱状图">']
    if lo < 0:
        parts.append(f'<line x1="{zero:.1f}" x2="{zero:.1f}" y1="{T}" y2="{H - T}" class="grid"/>')
    for i, (lab, v) in enumerate(zip(labels, values)):
        yy = T + row * i
        xv = L + (W - L - R) * ((v or 0) - lo) / span
        x0, w = min(zero, xv), abs(xv - zero)
        c = PALETTE[2] if highlight == i else PALETTE[0]
        parts.append(f'<text x="{L - 8}" y="{yy + row / 2 + 4:.1f}" text-anchor="end" class="ax">{_e(lab)}</text>'
                     f'<rect x="{x0:.1f}" y="{yy + 6}" width="{w:.1f}" height="{row - 12}" rx="3" fill="{c}"/>'
                     f'<text x="{max(zero, xv) + 6:.1f}" y="{yy + row / 2 + 4:.1f}" class="val">{_e(fmt(v, unit))}</text>')
    parts.append("</svg>")
    return "".join(parts)


# ---------- 页面 ----------

CSS = """
:root{--ink:#1f2a37;--ink2:#4b5563;--ink3:#7b8494;--line:#e5e8ee;--bg:#fff;--bg2:#f5f7fa;--pri:#2f5d8a}
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;
font-size:1rem;line-height:1.7;color:var(--ink);background:var(--bg2)}
main{width:min(100% - 2rem,56rem);margin:2rem auto 3rem;background:var(--bg);border-radius:.75rem;padding:clamp(1.25rem,4vw,2.5rem);box-shadow:0 1px 3px rgb(0 0 0/.06)}
h1{font-size:clamp(1.5rem,4vw,2rem);margin:0 0 .25rem;line-height:1.3}h2{font-size:1.25rem;margin:2.25rem 0 .75rem;padding-top:1rem;border-top:1px solid var(--line)}
h3{font-size:1.05rem;margin:0 0 .5rem}.q{color:var(--ink2);margin:0 0 1rem}.demo{display:inline-block;background:#fdf3e4;color:#7a5418;border-radius:999px;padding:.1em .8em;font-size:.85rem;margin-bottom:.75rem}
ol.concl{padding-left:1.25rem;margin:0}ol.concl li{margin:.4rem 0;font-size:1.075rem}ol.concl b{color:var(--pri)}
.kpis{display:grid;gap:.75rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr))}
.kpi{background:var(--bg2);border-radius:.6rem;padding:.8rem 1rem}.kpi .l{font-size:.85rem;color:var(--ink3)}.kpi .v{font-size:1.6rem;font-weight:700;line-height:1.3}
.kpi .d{font-size:.85rem;color:var(--ink2)}.chart{margin:1.25rem 0 1.75rem}.chart p{color:var(--ink2);font-size:.9rem;margin:.25rem 0 0}
svg{width:100%;height:auto;display:block}svg .grid{stroke:var(--line)}svg .ax{fill:var(--ink3);font-size:.75rem}svg .val{fill:var(--ink);font-size:.75rem;font-weight:600}
.legend{display:flex;gap:1rem;flex-wrap:wrap;font-size:.85rem;color:var(--ink2)}.legend i{display:inline-block;width:.8rem;height:.8rem;border-radius:2px;margin-right:.3rem;vertical-align:-.05rem}
ul{padding-left:1.25rem}li{margin:.3rem 0}.tag{font-size:.8rem;color:var(--ink3);border:1px solid var(--line);border-radius:4px;padding:0 .35em;margin-right:.3rem}
dl.scope{display:grid;grid-template-columns:max-content 1fr;gap:.4rem 1rem;margin:0}dl.scope dt{color:var(--ink3)}dl.scope dd{margin:0}
@media (max-width:36rem){dl.scope{grid-template-columns:1fr}dl.scope dd{margin-bottom:.5rem}}
"""

_BAD = [("留了待补占位", re.compile(r"【\s*待补|\[\s*待补|XXX|TODO"))]

class Report:
    def __init__(self, title: str, question: str = "", demo: bool = False):
        self.title, self.question, self.demo = title, question, demo
        self.conclusions: list[str] = []
        self.kpis: list[str] = []
        self.charts: list[str] = []
        self.empty_charts: list[str] = []
        self.reason_html = ""
        self.scope_html = ""

    def conclusion(self, text: str, number: str = "") -> None:
        """一句话结论加一个数（number 会加粗）。最多 3 条。"""
        self.conclusions.append(_e(text) + (f" <b>{_e(number)}</b>" if number else ""))

    def kpi(self, label: str, value: str, delta: float | None = None, delta_label: str = "", note: str = "") -> None:
        d = f"{delta_label} {arrow(delta)} {fmt_pct(delta)}".strip() if delta is not None else ""
        d = " · ".join(x for x in (d, note) if x)
        self.kpis.append(f'<div class="kpi"><div class="l">{_e(label)}</div><div class="v">{_e(value)}</div>'
                         + (f'<div class="d">{_e(d)}</div>' if d else "") + "</div>")

    def line(self, title: str, labels: Sequence, series: dict, unit: str = "", note: str = "") -> None:
        """折线看趋势。series 的值传 {标签: 值}（total() 的结果）按标签对齐；title 写结论，不写「图 1」。"""
        if series and all(isinstance(v, dict) and not v for v in series.values()):
            raise SystemExit(f"图「{title}」的系列在筛选后都没有数据（total() 返回空）：放宽 where 条件，或去掉这张图")
        self._chart(title, line_svg(labels, series, unit), note)

    def bar(self, title: str, labels: Sequence, values: Sequence[float], unit: str = "", note: str = "",
            highlight: int | None = None) -> None:
        """柱状看对比。title 写结论。"""
        self._chart(title, bar_svg(labels, values, unit, highlight), note)

    def _chart(self, title: str, svg: str, note: str) -> None:
        if "<polyline" not in svg and "<circle" not in svg and "<rect" not in svg:
            self.empty_charts.append(title)
        self.charts.append(f'<figure class="chart"><h3>{_e(title)}</h3>{svg}'
                           + (f"<p>{_e(note)}</p>" if note else "") + "</figure>")

    def reasons(self, causes: Sequence[str], guesses: Sequence[str] = (), actions: Sequence[str] = ()) -> None:
        """数据支持的原因、推测（会标「推测」）、下一步动作。"""
        items = [f"<li>{_e(c)}</li>" for c in causes] + [f'<li><span class="tag">推测</span>{_e(g)}</li>' for g in guesses]
        self.reason_html = f"<ul>{''.join(items)}</ul>" + (
            f"<h3>建议</h3><ul>{''.join(f'<li>{_e(a)}</li>' for a in actions)}</ul>" if actions else "")

    def scope(self, caliber: str, source: str, limits: Sequence[str] = ()) -> None:
        lim = "；".join(limits) if limits else "无"
        self.scope_html = (f'<dl class="scope"><dt>口径</dt><dd>{_e(caliber)}</dd><dt>数据来源</dt><dd>{_e(source)}</dd>'
                           f"<dt>局限</dt><dd>{_e(lim)}</dd></dl>")

    def html(self) -> str:
        if not self.conclusions:
            raise SystemExit("还没有结论：至少写一条 conclusion()")
        if len(self.conclusions) > 3:
            raise SystemExit("结论最多 3 条")
        demo = '<div class="demo">演示数据（虚构），不作真实结论</div>' if self.demo else ""
        q = f'<p class="q">{_e(self.question)}</p>' if self.question else ""
        body = (f"<main>{demo}<h1>{_e(self.title)}</h1>{q}"
                f"<h2>结论</h2><ol class=\"concl\">{''.join(f'<li>{c}</li>' for c in self.conclusions)}</ol>"
                + (f"<h2>关键指标</h2><div class=\"kpis\">{''.join(self.kpis)}</div>" if self.kpis else "")
                + (f"<h2>图表</h2>{''.join(self.charts)}" if self.charts else "")
                + (f"<h2>原因与建议</h2>{self.reason_html}" if self.reason_html else "")
                + f"<h2>口径与数据</h2>{self.scope_html or '<p>（未写口径）</p>'}</main>")
        return (f'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
                f'<meta name="viewport" content="width=device-width, initial-scale=1"><title>{_e(self.title)}</title>'
                f"<style>{CSS}</style></head><body>{body}</body></html>\n")

    def write(self, path: str) -> None:
        """自查（无占位、五段都有内容、每张图都有数据点；页面里的文字都经过转义，样式写死，不会带外链）后写文件，打一行摘要；不过则不写、退出码 1。"""
        page = self.html()
        problems = [label for label, rx in _BAD if rx.search(page)]
        problems += [f"图「{t}」没有数据点" for t in self.empty_charts]
        missing = [n for n, ok in (("关键指标", self.kpis), ("图表", self.charts), ("原因与建议", self.reason_html),
                                   ("口径与数据", self.scope_html)) if not ok]
        if missing:
            problems.append("缺少：" + "、".join(missing))
        if problems:
            raise SystemExit("自查不过，没有写文件：" + "；".join(problems))
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(page)
        print(f"已写 {path}：{len(page.encode('utf-8'))} 字节；结论 {len(self.conclusions)} 条、指标 {len(self.kpis)} 个、"
              f"图 {len(self.charts)} 张；自查通过。")

#!/usr/bin/env python3
"""网页工坊的页面骨架：模型只写内容区，这个脚本套上 <head>、公共样式与配色，写出能直接打开的页面并自查。

用法（一条命令，内容区走 heredoc）：
  python3 build.py --out <交付目录>/index.html --title "页面标题" [--primary "#2b59c3"] [--accent "#e8833a"] <<'EOF'
  <header class="hero">…</header>
  <main>…</main>
  <footer class="site">…</footer>
  EOF
只自查已有页面（按意见改完后）：
  python3 build.py --check <交付目录>/index.html

只用标准库。自查（不从外网取内容、不留占位；<a> 外链放行）不过时不写文件，退出码 1，并打出哪一处不过。
"""
from __future__ import annotations

import argparse
import html
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CSS_PATH = os.path.join(HERE, "..", "base.css")
COLOR = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")

# 自查规则：(说明, 正则)。意见要落在真实文字上、不留占位。外链另按 external_refs 查。
CHECKS = [
    ("留了待补占位", re.compile(r"【\s*待补|\[\s*待补|待补充：|XXX|_{4,}")),
]

# 外链判据照抄平台的自包含检查（packages/workshop/src/self-contained.ts）：只查会取内容的标签属性、
# 取内容的 <link rel>、CSS 的 url() 与 @import；<a>/<area> 的 href 是给人点的链接，放行。
FETCHING_REL = {"stylesheet", "preload", "modulepreload", "prefetch", "icon", "shortcut",
                "apple-touch-icon", "mask-icon", "manifest"}
FETCH_ATTRS = {
    "script": ["src"], "img": ["src", "srcset"], "source": ["src", "srcset"], "video": ["src", "poster"],
    "audio": ["src"], "track": ["src"], "iframe": ["src"], "embed": ["src"], "object": ["data"],
    "input": ["src"], "image": ["href", "xlink:href"], "use": ["href", "xlink:href"],
    "feimage": ["href", "xlink:href"],
}
_TAG = re.compile(r"""<([a-z][a-z0-9:-]*)\b((?:"[^"]*"|'[^']*'|[^>"'])*)>""", re.I)
_ATTR = re.compile(r"""([a-z_:][-a-z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))""", re.I)
_URL = re.compile(r"""url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s"']*))\s*\)""", re.I)
_IMPORT = re.compile(r"""@import\s+(?:url\(\s*)?(?:"([^"]*)"|'([^']*)')""", re.I)


def _is_external(raw: str) -> bool:
    ref = raw.strip()
    if not ref or ref.startswith("#"):
        return False
    if ref.startswith("//"):
        return True
    m = re.match(r"([a-z][a-z0-9+.-]*):", ref, re.I)
    return bool(m) and m.group(1).lower() not in ("data", "blob", "about")


def _spaces(s: str) -> str:
    return re.sub(r"[^\n]", " ", s)


def _css_refs(css: str) -> list[tuple[int, str]]:
    """CSS 里的 (偏移, 地址)；注释先空白掉（cssRefs）。"""
    css = re.sub(r"/\*.*?\*/", lambda m: _spaces(m.group(0)), css, flags=re.S)
    return [(m.start(), next((g for g in m.groups() if g is not None), "")) for rx in (_URL, _IMPORT) for m in rx.finditer(css)]


def external_refs(text: str) -> list[tuple[int, str]]:
    """页面里会让浏览器去外网取内容的引用：(行号, 地址)。逐段对应平台 self-contained.ts 的 markupRefs。"""
    # 注释与 <script> 正文一次扫、按出现顺序匹配（blankCommentsAndScripts）：脚本里的 <!-- 不当注释开头。
    scan = re.sub(
        r"""<!--.*?-->|(<script\b(?:"[^"]*"|'[^']*'|[^>"'])*>)(.*?)(</script>)""",
        lambda m: _spaces(m.group(0)) if m.group(1) is None else m.group(1) + _spaces(m.group(2)) + m.group(3),
        text,
        flags=re.S | re.I,
    )
    line = lambda i: scan.count("\n", 0, i) + 1
    found: list[tuple[int, str]] = []
    for t in _TAG.finditer(scan):
        name = t.group(1).lower()
        attrs = {a.group(1).lower(): next((g for g in a.groups()[1:] if g is not None), "") for a in _ATTR.finditer(t.group(2))}
        ln = line(t.start())
        if name == "link" and "href" in attrs and set(attrs.get("rel", "").lower().split()) & FETCHING_REL:
            found.append((ln, attrs["href"]))
        for a in FETCH_ATTRS.get(name, []):
            v = attrs.get(a)
            if v is None:
                continue
            if a == "srcset":
                found += [(ln, p.strip().split()[0]) for p in v.split(",") if p.strip()]
            else:
                found.append((ln, v))
        if "style" in attrs:
            found += [(line(t.start() + off), r) for off, r in _css_refs(attrs["style"])]
    for blk in re.finditer(r"<style\b[^>]*>(.*?)</style>", scan, re.S | re.I):
        body_at = blk.start() + (blk.group(0).find(blk.group(1)) or 0)
        found += [(line(body_at + off), r) for off, r in _css_refs(blk.group(1))]
    out, seen = [], set()
    for ln, ref in found:
        if _is_external(ref) and (ln, ref) not in seen:
            seen.add((ln, ref))
            out.append((ln, ref))
    return out


def check(text: str) -> list[str]:
    problems = [f"第 {ln} 行：引用了外网内容（图片、脚本、样式、字体、内嵌页不能取外网）：{ref[:60]!r}"
                for ln, ref in external_refs(text)]
    for label, rx in CHECKS:
        m = rx.search(text)
        if m:
            line = text.count("\n", 0, m.start()) + 1
            problems.append(f"第 {line} 行：{label}：{m.group(0)[:60]!r}")
    return problems


def summary(text: str) -> str:
    tags = {t: len(re.findall(rf"<{t}\b", text, re.I)) for t in ("section", "h2", "h3", "a", "svg", "img")}
    return f"{len(text.encode('utf-8'))} 字节；" + "，".join(f"{k} {v}" for k, v in tags.items())


def build(body: str, title: str, primary: str, accent: str, lang: str) -> str:
    if re.search(r"<!doctype|<html\b|<head\b|<body\b", body, re.I):
        raise SystemExit("内容区不要带 <!doctype>、<html>、<head>、<body>：这些由骨架生成，只写 <body> 里面的部分。")
    # 内容区开头可以有一段 <style> 写本页特有的少量样式，挪进 <head>，排在公共样式后面。
    extra = []
    while True:
        m = re.match(r"\s*<style[^>]*>(.*?)</style>", body, re.S | re.I)
        if not m:
            break
        extra.append(m.group(1).strip())
        body = body[m.end():]
    with open(CSS_PATH, encoding="utf-8") as f:
        css = f.read()
    theme = f":root {{ --primary: {primary}; --accent: {accent}; }}"
    styles = "\n".join([css.strip(), theme, *extra])
    return (
        f'<!doctype html>\n<html lang="{html.escape(lang)}">\n<head>\n<meta charset="utf-8">\n'
        f'<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        f"<title>{html.escape(title)}</title>\n<style>\n{styles}\n</style>\n</head>\n<body>\n"
        f"{body.strip()}\n</body>\n</html>\n"
    )


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", help="要写出的页面路径（交付目录下的 .html）")
    ap.add_argument("--title", help="浏览器标签上的标题")
    ap.add_argument("--primary", default="#2b59c3", help="主色，#rgb 或 #rrggbb")
    ap.add_argument("--accent", default="#e8833a", help="强调色（按钮、价格），#rgb 或 #rrggbb")
    ap.add_argument("--lang", default="zh-CN")
    ap.add_argument("--check", metavar="FILE", help="只自查一个已有页面，不写文件")
    a = ap.parse_args()

    if a.check:
        with open(a.check, encoding="utf-8") as f:
            text = f.read()
        problems = check(text)
        for p in problems:
            print("不过：" + p)
        print(("自查不过：" if problems else "自查通过：") + summary(text))
        sys.exit(1 if problems else 0)

    if not a.out or not a.title:
        ap.error("写页面要给 --out 和 --title")
    for name in ("primary", "accent"):
        if not COLOR.match(getattr(a, name)):
            ap.error(f"--{name} 要写成 #rgb 或 #rrggbb")
    body = sys.stdin.read()
    if not body.strip():
        ap.error("内容区是空的：用 heredoc 从标准输入传进来")
    page = build(body, a.title, a.primary, a.accent, a.lang)
    problems = check(page)
    if problems:
        for p in problems:
            print("不过：" + p)
        print("没有写文件：改好内容区后重跑这条命令。")
        sys.exit(1)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, "w", encoding="utf-8") as f:
        f.write(page)
    print(f"已写 {a.out}：{summary(page)}；自查通过（不从外网取图片、脚本、样式与字体，无待补占位；给人点的外链照常放行）。")


if __name__ == "__main__":
    main()

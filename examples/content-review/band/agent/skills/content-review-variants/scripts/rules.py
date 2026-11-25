#!/usr/bin/env python3
"""一条命令打出本回合稿子类型对应的变体说明：读 source 的 form.json 取 variant，打出同目录上一级的 <variant>.md。

用法：python3 .agent/workshop/skills/content-review-variants/scripts/rules.py [form.json 路径]
缺省读 .agent/band-inputs/intake/source/main/form.json。读不到表单或变体文件时打出原因，退出码 1。
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
VARIANTS = ("lesson-plan", "manual", "reader", "exam")
form_path = sys.argv[1] if len(sys.argv) > 1 else ".agent/band-inputs/intake/source/main/form.json"
try:
    with open(form_path, encoding="utf-8") as f:
        form = json.load(f)
except (OSError, ValueError) as e:
    print(f"读不到稿子表单 {form_path}：{e}。只按 instructions.md 的表审，回执里说明。")
    sys.exit(1)
variant = form.get("variant")
print(f"稿名：{form.get('title', '（未填）')}；稿子类型：{variant}")
if variant not in VARIANTS:
    print(f"没有「{variant}」这个变体的说明。只按 instructions.md 的表审，回执里说明。")
    sys.exit(1)
with open(os.path.join(HERE, "..", f"{variant}.md"), encoding="utf-8") as f:
    print(f.read())

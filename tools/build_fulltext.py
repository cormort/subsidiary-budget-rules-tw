#!/usr/bin/env python3
"""Build fulltext/*.html from fulltext/txt/*.txt and link year cells in index.html."""
import html, json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
FT = ROOT / "fulltext"
META = json.loads((ROOT / "tools" / "fulltext_meta.json").read_text(encoding="utf-8"))
GAZ = "https://gazette.nat.gov.tw/egFront/detail.do?metaid={}&log=detailLog"
TABS = {"zhixing": "執行要點", "bianzhi": "編製辦法", "gongtong": "共同項目規範", "difang": "縣市版執行要點"}  # 總覽頁標籤與順序
assert set(TABS) == set(META)
CN_NUM = "一二三四五六七八九十百零"
RE_CHAP = re.compile(rf"^第[\s　]*[{CN_NUM}]+[\s　]*章")
RE_ART = re.compile(rf"^(第[\s　]*[{CN_NUM}]+[\s　]*條(?:之[{CN_NUM}]+)?)[\s　]*(.*)$")
RE_HEAD = re.compile(r"^([壹貳參肆伍陸柒捌玖拾]+、|[甲乙丙丁戊己庚辛]、)")


RE_PART = re.compile(rf"^第[\s　]*[{CN_NUM}]*$")


def lines_of(txt):
    """Non-empty lines; re-join article numbers the gazette page split, e.g. 第 / 十一 / 條…"""
    out = []
    for raw in txt.splitlines():
        s = raw.strip().lstrip("﻿")
        if not s:
            continue
        if out and RE_PART.match(out[-1]) and (re.fullmatch(rf"[{CN_NUM}]+(?:[\s　]*條.*)?", s) or s.startswith("條")):
            out[-1] = out[-1] + "　" + s
            continue
        out.append(s)
    return out


def body_html(lines):
    parts = []
    for n, s in enumerate(lines):  # id 供 controls.html 連到段落
        e = html.escape(s)
        if RE_CHAP.match(s):
            parts.append(f'<h3 id="p{n}">{e}</h3>')
        elif (m := RE_ART.match(s)):
            parts.append(f'<p id="p{n}" class="art"><strong>{html.escape(m.group(1))}</strong>{"　" + html.escape(m.group(2)) if m.group(2) else ""}</p>')
        elif RE_HEAD.match(s) and len(s) < 40:
            parts.append(f'<p id="p{n}" class="head"><strong>{e}</strong></p>')
        else:
            parts.append(f'<p id="p{n}">{e}</p>')
    return "\n".join(parts)


def page(title, inner, depth=1):
    up = "../" * depth
    return f"""<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title>
<link rel="stylesheet" href="{up}style.css">
</head>
<body>
<div class="wrap single">
<main>
<p class="crumbs"><a href="{up}index.html">修正整理</a> › <a href="index.html">各年度原始條文</a></p>
{inner}
<footer>原始條文照錄自標示之出處，僅調整換行；如需引用請以原始法規文件為準。</footer>
</main>
</div>
</body>
</html>
"""


def src_link(kind, y):
    s = META[kind]["src"].get(str(y))
    if not s:
        return None
    return GAZ.format(s) if kind == "bianzhi" else s


def build():
    have = {}
    for kind, m in META.items():
        lo, hi = m["range"]
        have[kind] = [y for y in range(lo, hi + 1) if (FT / "txt" / f"{kind}-{y}.txt").exists()]
        for i, y in enumerate(have[kind]):
            lines = lines_of((FT / "txt" / f"{kind}-{y}.txt").read_text(encoding="utf-8"))
            alt = m.get("renamed")  # official name differs in years from..to (either end optional)
            name = alt["name"] if alt and alt.get("from", lo) <= y <= alt.get("to", hi) else m["name"]
            title = f"{y}年度　{name}（原始條文）"
            link = src_link(kind, y)
            src = f'<a href="{html.escape(link)}">原始出處</a>' if link else "原始出處：使用者提供之主計總處檔案"
            prev = f'<a href="{kind}-{have[kind][i-1]}.html">‹ {have[kind][i-1]}年度</a>' if i else ""
            nxt = f'<a href="{kind}-{have[kind][i+1]}.html">{have[kind][i+1]}年度 ›</a>' if i + 1 < len(have[kind]) else ""
            inner = (f"<h1>{html.escape(title)}</h1>\n"
                     f'<p class="legend">{html.escape(m["note"])}　{src}　<a href="txt/{kind}-{y}.txt">純文字</a></p>\n'
                     f'<p class="pager">{prev}<span></span>{nxt}</p>\n'
                     f'<div class="fulltext">\n{body_html(lines)}\n</div>\n'
                     f'<p class="pager">{prev}<span></span>{nxt}</p>')
            (FT / f"{kind}-{y}.html").write_text(page(title, inner), encoding="utf-8")

    sec = []
    for kind in TABS:
        m = META[kind]
        lo, hi = m["range"]
        cells = []
        for y in range(lo, hi + 1):
            if y in have[kind]:
                cells.append(f'<a class="yr" href="{kind}-{y}.html">{y}</a>')
            else:
                cells.append(f'<span class="yr miss" title="尚未取得全文">{y}</span>')
        missing = [y for y in range(lo, hi + 1) if y not in have[kind]]
        miss_txt = ("全部年度均已收錄。" if not missing else
                    f"尚未取得全文：{missing[0]}–{missing[-1]}年度" if missing == list(range(missing[0], missing[-1] + 1))
                    else "尚未取得全文：" + "、".join(map(str, missing)) + "年度")
        if missing:
            miss_txt += "。灰色年度為尚未取得，取得後補上。"
        sec.append(f"<h2 id=\"{kind}\">{html.escape(m['name'])}（{lo}–{hi}年度）</h2>\n<p class=\"legend\">{html.escape(m['note'])}</p>\n"
                   f'<p class="years">{"".join(cells)}</p>\n<p>{miss_txt}</p>')
    inner = "<h1>各年度原始條文</h1>\n<p>點年度看該年度全文。比對表中的年度也可直接點進來。要看兩個年度差在哪裡，請用<a href=\"../compare.html\">兩年對照</a>。</p>\n" + "\n".join(sec)
    doc = page("各年度原始條文｜附屬單位預算三規範", inner)
    names = json.dumps(list(TABS.values()), ensure_ascii=False)
    doc = doc.replace("</body>", f'<script src="../tabs.js"></script>\n<script>makeTabs([...document.querySelectorAll("main>h2")],{names},"規範種類");</script>\n</body>')
    (FT / "index.html").write_text(doc, encoding="utf-8")
    return have


SECTIONS = {  # h2 id prefix in index.html -> kind
    "一附屬單位預算執行要點": "zhixing",
    "二中央政府總預算附屬單位預算編製辦法": "bianzhi",
    "三附屬單位預算共同項目編列作業規範": "gongtong",
}


def link_index(have):
    p = ROOT / "index.html"
    doc = p.read_text(encoding="utf-8")
    chunks = re.split(r"(<h2\s+id=\"[^\"]*\">)", doc)
    out = [chunks[0]]
    for i in range(1, len(chunks), 2):
        hid = re.search(r'id="([^"]*)"', chunks[i]).group(1)
        body = chunks[i + 1]
        kind = next((k for pre, k in SECTIONS.items() if hid.startswith(pre)), None)
        if kind:
            ys = set(have[kind])
            if kind == "zhixing":
                # third column holds 生效年度 like "102年度" or "101年1月1日"; link the first (date) cell by that year
                def rep(m):
                    row = m.group(0)
                    cells = re.findall(r"<td>(.*?)</td>", row, re.S)
                    if len(cells) < 3 or "<a " in cells[0]:  # already linked by an earlier run
                        return row
                    ym = re.match(r"(?:<strong>)?(\d{3})年", cells[2])
                    if ym and int(ym.group(1)) in ys:
                        y = ym.group(1)
                        return row.replace(f"<td>{cells[0]}</td>", f'<td><a href="fulltext/zhixing-{y}.html">{cells[0]}</a></td>', 1)
                    return row
                body = re.sub(r"<tr[^>]*>.*?</tr>", rep, body, flags=re.S)
            else:
                body = re.sub(r"<td>(\d{3})</td>",
                              lambda m: (f'<td><a href="fulltext/{kind}-{m.group(1)}.html" title="看{m.group(1)}年度原始條文">{m.group(1)}</a></td>'
                                         if int(m.group(1)) in ys else m.group(0)), body)
        out += [chunks[i], body]
    p.write_text("".join(out), encoding="utf-8")


if __name__ == "__main__":
    have = build()
    link_index(have)
    for k, v in have.items():
        print(k, v)

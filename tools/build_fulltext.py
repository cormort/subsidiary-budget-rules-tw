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

NAV_ITEMS = [
    ("home", "index.html", "修正總覽"),
    ("controls", "controls.html", "管制性項目"),
    ("compare", "compare.html", "兩年對照"),
    ("fulltext", "fulltext/index.html", "原始條文"),
]

THEME_INIT = "<script>try{var t=localStorage.getItem('sbr-theme');if(t)document.documentElement.setAttribute('data-theme',t)}catch(e){}</script>"
FONTS_HTML = (
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    '<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;600;700&family=Noto+Serif+TC:wght@600;700&display=swap" rel="stylesheet">'
)


def lines_of(txt):
    """Non-empty lines; re-join article numbers the gazette page split, e.g. 第 / 十一 / 條…"""
    out = []
    for raw in txt.splitlines():
        s = raw.strip().lstrip("\ufeff")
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


def site_header(up, active):
    links = []
    for key, href, label in NAV_ITEMS:
        cur = ' aria-current="page"' if key == active else ""
        links.append(f'<a href="{up}{href}"{cur}>{label}</a>')
    return (
        '<header class="site-header">\n'
        '<div class="site-header-inner">\n'
        f'<a class="brand" href="{up}index.html">\n'
        '<span class="brand-seal" aria-hidden="true">預</span>\n'
        '<span class="brand-text">\n'
        '<span class="brand-title">附屬單位預算三規範</span>\n'
        '<span class="brand-sub">100–116年度修正與條文檢索</span>\n'
        '</span>\n'
        '</a>\n'
        f'<nav class="site-nav" aria-label="主導覽">\n{"".join(links)}\n</nav>\n'
        '<div class="header-actions">\n'
        '<button type="button" class="theme-btn" id="theme-toggle" aria-label="切換深淺色主題">深色</button>\n'
        '</div>\n'
        '</div>\n'
        '</header>'
    )


def page(
    title,
    inner,
    depth=1,
    *,
    active="fulltext",
    page_type="fulltext",
    footer="原始條文照錄自標示之出處，僅調整換行；如需引用請以原始法規文件為準。",
    wrap_class="wrap single",
    description=None,
    extra_scripts="",
):
    up = "../" * depth
    desc_tag = f'\n<meta name="description" content="{html.escape(description)}">' if description else ""
    extra = f"\n{extra_scripts}" if extra_scripts else ""
    return f"""<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title>{desc_tag}
{THEME_INIT}
{FONTS_HTML}
<link rel="stylesheet" href="{up}style.css">
</head>
<body data-page="{html.escape(page_type)}">
<a class="skip-link" href="#main-content">跳至主要內容</a>
{site_header(up, active)}
<div class="{wrap_class}">
<main id="main-content">
{inner}
<footer data-tab-stop>{html.escape(footer)}</footer>
</main>
</div>{extra}
<script src="{up}site.js"></script>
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
            src_btn = (
                f'<a class="doc-btn" href="{html.escape(link)}" target="_blank" rel="noopener noreferrer">原始出處 ↗</a>'
                if link
                else '<span class="legend">原始出處：使用者提供之主計總處檔案</span>'
            )
            cmp_btn = ""
            if i > 0:
                py = have[kind][i - 1]
                cmp_btn = f'<a class="doc-btn is-primary" href="../compare.html#a={kind}-{py}&amp;b={kind}-{y}">與 {py} 年度對照</a>'
            elif len(have[kind]) > 1:
                ny = have[kind][1]
                cmp_btn = f'<a class="doc-btn is-primary" href="../compare.html#a={kind}-{y}&amp;b={kind}-{ny}">與 {ny} 年度對照</a>'
            prev = f'<a href="{kind}-{have[kind][i-1]}.html">‹ {have[kind][i-1]}年度</a>' if i else "<span></span>"
            nxt = f'<a href="{kind}-{have[kind][i+1]}.html">{have[kind][i+1]}年度 ›</a>' if i + 1 < len(have[kind]) else "<span></span>"
            crumbs = (
                f'<p class="crumbs"><a href="../index.html">修正總覽</a> <span class="sep">›</span> '
                f'<a href="index.html">各年度原始條文</a> <span class="sep">›</span> '
                f'<a href="index.html#{kind}">{html.escape(TABS[kind])}</a> <span class="sep">›</span> '
                f'<span>{y}年度</span></p>'
            )
            inner = (
                f'<section class="page-head">\n{crumbs}\n'
                f"<h1>{html.escape(title)}</h1>\n"
                f'<p class="legend">{html.escape(m["note"])}</p>\n'
                f'<div class="doc-actions">{cmp_btn}{src_btn}<a class="doc-btn" href="txt/{kind}-{y}.txt">純文字 (.txt)</a></div>\n'
                f"</section>\n"
                f'<nav class="pager" aria-label="前後年度">{prev}{nxt}</nav>\n'
                f'<div class="fulltext">\n{body_html(lines)}\n</div>\n'
                f'<nav class="pager" aria-label="前後年度">{prev}{nxt}</nav>'
            )
            (FT / f"{kind}-{y}.html").write_text(
                page(title, inner, depth=1, active="fulltext", page_type="fulltext"),
                encoding="utf-8",
            )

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
        miss_txt = (
            f"共收錄 {len(have[kind])} 個年度，全部年度均已齊全。"
            if not missing
            else f"尚未取得全文：{missing[0]}–{missing[-1]}年度。灰色年度為尚未取得，取得後補上。"
            if missing == list(range(missing[0], missing[-1] + 1))
            else "尚未取得全文：" + "、".join(map(str, missing)) + "年度。灰色年度為尚未取得，取得後補上。"
        )
        cta = ""
        if len(have[kind]) >= 2:
            y1, y2 = have[kind][-2], have[kind][-1]
            cta = f'<a class="archive-cta" href="../compare.html#a={kind}-{y1}&amp;b={kind}-{y2}">對照最新兩年（{y1} → {y2}年度）→</a>'
        sec.append(
            f'<h2 id="{kind}">{html.escape(m["name"])}（{lo}–{hi}年度）</h2>\n'
            f'<p class="legend">{html.escape(m["note"])}</p>\n'
            f'<div class="archive-meta"><span class="legend">{miss_txt}</span>{cta}</div>\n'
            f'<div class="years">{"".join(cells)}</div>'
        )
    inner = (
        '<section class="page-head">\n'
        '<p class="crumbs"><a href="../index.html">修正總覽</a> <span class="sep">›</span> <span>各年度原始條文</span></p>\n'
        "<h1>各年度原始條文</h1>\n"
        '<p class="legend">點選年度查看完整條文，也可由首頁修正表的年度直接連入。若要逐點並排查看跨年度文字異動，請使用<a href="../compare.html">兩年對照</a>。</p>\n'
        "</section>\n"
        + "\n".join(sec)
    )
    names = json.dumps(list(TABS.values()), ensure_ascii=False)
    scripts = f'<script src="../tabs.js"></script>\n<script>makeTabs([...document.querySelectorAll("main>h2")],{names},"規範種類");</script>'
    doc = page(
        "各年度原始條文｜附屬單位預算三規範",
        inner,
        depth=1,
        active="fulltext",
        page_type="fulltext-index",
        description="附屬單位預算執行要點、編製辦法、共同項目編列作業規範及縣市版執行要點各年度原始條文全文檔庫。",
        extra_scripts=scripts,
    )
    (FT / "index.html").write_text(doc, encoding="utf-8")
    return have


SECTIONS = {  # h2 id prefix in index.html -> kind
    "一附屬單位預算執行要點": "zhixing",
    "二中央政府總預算附屬單位預算編製辦法": "bianzhi",
    "三附屬單位預算共同項目編列作業規範": "gongtong",
}

HERO_EXTRA = """<div class="quick-cards">
<a class="quick-card" href="controls.html"><span class="quick-card-title">管制性項目對照 <span>→</span></span><span class="quick-card-desc">用人、旅費、宣導、車輛與資本支出之編列標準與執行限制</span></a>
<a class="quick-card" href="compare.html"><span class="quick-card-title">兩年條文對照 <span>→</span></span><span class="quick-card-desc">任選兩年度逐點並排比對，即時標示文字增刪與點次移動</span></a>
<a class="quick-card" href="fulltext/index.html"><span class="quick-card-title">各年度原始條文 <span>→</span></span><span class="quick-card-desc">完整收錄 100–116 年度 54 份條文全文與純文字檔</span></a>
</div>
<div class="downloads"><span class="downloads-label">原始彙整下載</span><a href="附屬單位預算三規範近15年修正整理.md" download>Markdown (.md)</a><a href="附屬單位預算三規範近15年修正整理.xlsx" download>Excel (.xlsx)</a></div>"""


def link_index(have):
    p = ROOT / "index.html"
    doc = p.read_text(encoding="utf-8")

    # 將首頁開頭的 H1 與範圍資訊段包進編輯誌 Hero 卡片（具冪等性）
    if '<section class="hero-card">' not in doc:
        doc = re.sub(
            r'(<h1\b[^>]*>.*?</h1>\s*)<p>(.*?)</p>',
            lambda m: (
                '<section class="hero-card">\n'
                '<span class="hero-kicker">15年法規沿革研究檔案</span>\n'
                f'{m.group(1)}<p class="hero-meta">{m.group(2)}</p>\n'
                f'{HERO_EXTRA}\n'
                '</section>'
            ),
            doc,
            count=1,
            flags=re.S,
        )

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
                        return row.replace(f"<td>{cells[0]}</td>", f'<td><a href="fulltext/zhixing-{y}.html" title="看{y}年度原始條文">{cells[0]}</a></td>', 1)
                    return row
                body = re.sub(r"<tr[^>]*>.*?</tr>", rep, body, flags=re.S)
            else:
                body = re.sub(
                    r"(<tr>\s*)<td>(\d{3})</td>",
                    lambda m: (
                        f'{m.group(1)}<td><a href="fulltext/{kind}-{m.group(2)}.html" title="看{m.group(2)}年度原始條文">{m.group(2)}</a></td>'
                        if int(m.group(2)) in ys
                        else m.group(0)
                    ),
                    body,
                )
        out += [chunks[i], body]
    p.write_text("".join(out), encoding="utf-8")


if __name__ == "__main__":
    have = build()
    link_index(have)
    for k, v in have.items():
        print(k, v)

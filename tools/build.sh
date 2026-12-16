#!/bin/sh
# Rebuild the site: comparison page, then full-text pages and year links.
set -e
cd "$(dirname "$0")/.."
pandoc 附屬單位預算三規範近15年修正整理.md -f gfm -t html5 --standalone --template=tools/template.html --toc --toc-depth=3 --metadata pagetitle="附屬單位預算三規範近15年修正整理" -o index.html
python3 tools/build_fulltext.py
python3 tools/build_controls.py

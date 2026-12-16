# 附屬單位預算三規範近15年修正整理

整理附屬單位預算執行要點（100–115年度）、中央政府總預算附屬單位預算編製辦法（101–116年度）、附屬單位預算共同項目編列作業規範（102–116年度）歷年修正。

- 網頁：`index.html`（GitHub Pages）
- 原始資料：`附屬單位預算三規範近15年修正整理.md`、`附屬單位預算三規範近15年修正整理.xlsx`

## 更新網頁

修改 Markdown 後重建：

```
pandoc 附屬單位預算三規範近15年修正整理.md -f gfm -t html5 --standalone \
  --template=tools/template.html --toc --toc-depth=3 \
  --metadata pagetitle="附屬單位預算三規範近15年修正整理" -o index.html
```

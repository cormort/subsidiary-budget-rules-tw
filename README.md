# 附屬單位預算三規範近15年修正整理

整理附屬單位預算執行要點（100–115年度）、中央政府總預算附屬單位預算編製辦法（101–116年度）、附屬單位預算共同項目編列作業規範（102–116年度）歷年修正。

- 網頁：`index.html`（GitHub Pages）
- 兩年對照：`compare.html`、`compare.js`（直接讀 `fulltext/*.html`，新增年度自動出現；以 `node tools/test_compare.js` 驗證）
- 管制性項目：`controls.html`（編列標準與執行限制對照，內容寫在 `tools/build_controls.py`；條文片段找不到或不唯一時會中止）
- 原始資料：`附屬單位預算三規範近15年修正整理.md`、`附屬單位預算三規範近15年修正整理.xlsx`
- 各年度原始條文：`fulltext/`（純文字放在 `fulltext/txt/`，出處列在 `tools/fulltext_meta.json`）

## 更新網頁

修改 Markdown 或 `fulltext/txt/` 後重建（需要 pandoc 與 python3）：

```
sh tools/build.sh
```

新增某年度原始條文：把純文字存成 `fulltext/txt/<種類>-<年度>.txt`（種類為 `zhixing` 執行要點、`difang` 100–106年度地方版執行要點、`bianzhi` 編製辦法、`gongtong` 共同項目規範），在 `tools/fulltext_meta.json` 把該種類的 `range` 結束年度改為新年度（沒改的話新年度不會出現），並在 `src` 補上出處，再重建。「兩年對照」會自動出現新年度；首頁整理表與 `tools/build_controls.py` 的管制性項目摘要需人工更新。

---
name: budget-rules-add-year
description: 把新年度的附屬單位預算規範（執行要點、共同項目編列作業規範、編製辦法）加進 subsidiary-budget-rules-tw 網站，並更新兩年對照、首頁整理表與管制性項目。當使用者說「116年度執行要點出來了」「新年度規範加進網站」「更新附屬單位預算網站」，或提供新年度的手冊／要點檔案時使用；查詢新年度是否已發布也適用。
---

# 新增年度：附屬單位預算三規範網站

- repo：https://github.com/cormort/subsidiary-budget-rules-tw （GitHub Pages，推上 `main` 即發布）
- 網站：https://cormort.github.io/subsidiary-budget-rules-tw/
- 本機副本：`~/Dev/Work/subsidiary-budget-rules-tw`。先確認工作目錄乾淨，再 `git pull`；不存在才重新 clone 到這裡。

| 種類 | 規範 | 通常發布時間 | 來源 |
|---|---|---|---|
| `zhixing` | 附屬單位預算執行要點 | 前一年12月下旬 | 主計總處「附屬單位預算執行作業手冊」 |
| `gongtong` | 附屬單位預算共同項目編列作業規範 | 前一年5月 | 主計總處「附屬單位預算編製作業手冊」附件 |
| `bianzhi` | 中央政府總預算附屬單位預算編製辦法 | 前一年5月 | 行政院公報 |

`difang`（縣市版執行要點）106年度後已併入 `zhixing`，不會再有新年度。

## 1. 確認已發布並取得檔案

- 公文：https://www.good.nat.gov.tw/odbbs/ 用主旨「附屬單位預算」查日期與文號（只有約113年以後的資料；查不到共同項目規範）。字號欄只填數字。
- 手冊：https://www.dgbas.gov.tw/News.aspx?n=1523&sms=0&page=1&PageSize=200 。優先用 Word 檔，沒有才用 PDF。
- 編製辦法：https://gazette.nat.gov.tw 搜標題「附屬單位預算」，記下網址的 `metaid`。
- 還沒發布就直說，不要拿草案或舊年度代替。

## 2. 存成純文字

存到 `fulltext/txt/<種類>-<年度>.txt`，格式比照前一年度同種類的檔案：一段一行，保留官方編號與全形字，不改任何文字。

PDF 轉文字後，對照原檔逐頁看過：斷行要接回、頁首頁尾頁碼要去掉、表格用「｜」分欄、文字順序不能錯亂。轉檔錯誤會被對照頁當成修正。

## 3. 更新設定並重建

`tools/fulltext_meta.json`：該種類的 `range` 結束年度改為新年度（漏改就不會出現），`src` 補出處（`bianzhi` 填 metaid，其他填網址）；取自 PDF 或 Word 的說明有變就改 `note`。

```bash
sh tools/build.sh
```

本機 pandoc 版本不同時，`index.html` 可能出現只有標籤屬性的差異，無妨。

## 4. 檢查

```bash
node ~/.claude/skills/budget-rules-add-year/check.js ~/Dev/Work/subsidiary-budget-rules-tw <種類> <年度>
```

會檢查點次連號與疑似斷行，並列出與前一年度的差異。每個「疑似」都要回原檔確認；差異若是轉檔錯誤，回步驟2修正。官方有附修正對照表時，逐點核對。再跑 `node tools/test_compare.js`；有官方點次可核對時，把新年度加進其中的 `KNOWN`。

## 5. 人工內容

- **首頁整理表**：`附屬單位預算三規範近15年修正整理.md` 與同名 `.xlsx` 都要加一列，並更新範圍年度、標題年度與「共幾年」等字樣。用步驟4的差異當底稿，只寫條文看得出來的事；修正原因沒有依據就不寫，查不到的文號寫「未查得文號」。
- **管制性項目**：改 `tools/build_controls.py` 的 `YEAR`，摘要裡的年度（如「不超過115年度預算數」）一併更新，再逐條核對摘要與新條文。條文片段找不到時建置會中止並指出是哪一條；但片段還在、金額已改時不會中止，所以金額與門檻要逐一看。
- README 的年度範圍。

寫法：點次用阿拉伯數字（第12點、第25點第4款）；用一般讀者看得懂的話；不寫「補強」「更正」「本次」等編修過程。

## 6. 發布

先讓使用者看變動點次與新增的整理表文字；使用者已說要直接上線就不用再問。

推送前用本機伺服器看首頁、兩年對照、管制性項目、各年度原始條文（桌機與手機寬度）。推上 `main` 後，用 `curl` 確認線上檔案與本機一致再回報。

## 注意事項（macOS）

- 改中文檔用 Python 或 Edit，不要用 BSD `sed`（會弄壞中文）。
- `ls` 若設了別名可能卡住，改用 `command ls`。
- 改 `.xlsx` 先備份，改完用 LibreOffice 轉 PDF 確認能開、版面正常。
- `git add` 要包含新檔；commit 失敗時不要接著 `--amend`，會改到上一筆。

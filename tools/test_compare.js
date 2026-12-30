// 以「修正整理」中已查證的修正點次驗證兩年對照的比對結果：node tools/test_compare.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const C = require('../compare.js');
const ROOT = path.join(__dirname, '..');
const CN = '一二三四五六七八九';
const num = s => { const [t, o] = s.includes('十') ? s.split('十') : ['', s]; return (s.includes('十') ? (t ? CN.indexOf(t) + 1 : 1) * 10 : 0) + (o ? CN.indexOf(o) + 1 : 0); };
const load = id => {
  const h = fs.readFileSync(path.join(ROOT, 'fulltext', id + '.html'), 'utf8').split('<div class="fulltext">')[1].split('</div>')[0];
  const lines = [...h.matchAll(/<(h3|p)[^>]*>(.*?)<\/\1>/gs)].map(m => m[2].replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  return C.parse(lines, id.startsWith('bianzhi'));
};
const changed = (a, b) => C.compare(load(a), load(b)).filter(r => !r.head && r.type !== 'same').map(r => num((r.b || r.a).no)).sort((x, y) => x - y);
const range = s => s.split(',').flatMap(x => { const [p, q] = x.split('-').map(Number); return q ? Array.from({ length: q - p + 1 }, (_, i) => p + i) : [p]; });
// 103：年報列 9,11,12,33,38,43，與條文不符，此處為條文比對結果；116：依116年度手冊底線標示核對
const KNOWN = { 101: '9,11,21,24,25,39,41', 103: '9,11,14,25,36,37', 104: '9,11,13,36,40', 105: '3,6,8,9,11-17,20,21,24,25,28,31-33,35-38,40', 106: '11,37',
  109: '2,8,10,12,26,33-35,37,40,41,43', 110: '4,7,8,10-27,29,30,33,35,37,39-41,43', 111: '4,10-12,14,19,22,24-26,39,44',
  112: '4,7,10-19,21-30,39,40,43', 113: '4,7,9,10,22,23,25,26,39,43', 115: '12,13,16,26,37,40', 116: '7,10,12-15,18,21,27,29,40,44' };
module.exports = { load, changed, range, KNOWN, num };
if (require.main === module) {
  assert.deepStrictEqual(['第九點', '第十點', '第十二點', '第二十點', '第四十九點'].map(C.arabic), ['第9點', '第10點', '第12點', '第20點', '第49點']);
  let bad = 0;
  for (const [y, s] of Object.entries(KNOWN)) {
    const got = changed(`zhixing-${y - 1}`, `zhixing-${y}`), want = range(s);
    const miss = want.filter(x => !got.includes(x)), extra = got.filter(x => !want.includes(x));
    if (miss.length || extra.length) bad++;
    console.log(y, `已查證 ${want.length} 點`, miss.length ? `漏 ${miss}` : '', extra.length ? `多 ${extra}` : '', miss.length || extra.length ? '' : '一致');
  }
  // 共同項目規範與章節標題回歸檢查：102/103 表內附註不得誤拆為頂層項次；所有相鄰年度章節標題均須正確配對
  assert.strictEqual(load('gongtong-102').units.filter(u => !u.head).length, 56);
  assert.strictEqual(load('gongtong-103').units.filter(u => !u.head).length, 56);
  // 還原檢查：差異片段拼回去必須等於兩邊原文
  for (const k of ['zhixing', 'bianzhi', 'gongtong', 'difang']) {
    const ys = fs.readdirSync(path.join(ROOT, 'fulltext')).filter(f => f.startsWith(k + '-')).map(f => f.slice(0, -5)).sort();
    for (let i = 1; i < ys.length; i++) {
      const A = load(ys[i - 1]), B = load(ys[i]), rows = C.compare(A, B);
      assert.strictEqual(rows.filter(r => r.head && (r.type === 'add' || r.type === 'del')).length, 0, `${ys[i - 1]}→${ys[i]} 標題配對失敗`);
      const side = s => rows.map(r => r[s]).filter(Boolean);
      assert.deepStrictEqual(side('b'), B.units); assert.strictEqual(side('a').length, A.units.length);
      for (const r of rows) {
        const P = C.compareParas(r.a, r.b), txt = (p, s) => p.runs ? p.runs.map(x => x[s === 'a' ? 1 : 2]).join('') : p[s] || '';
        for (const s of ['a', 'b']) if (r[s]) assert.strictEqual(P.map(p => txt(p, s)).join(''), r[s].paras.join(''));
      }
    }
    console.log(k, ys.length, '份，相鄰年度比對皆可還原原文');
  }
  process.exitCode = bad ? 1 : 0;
}

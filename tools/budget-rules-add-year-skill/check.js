// 用法：node check.js <repo路徑> <種類> <年度>
const path = require('path');
const [repo, kind, yearArg] = process.argv.slice(2);
const VALID = new Set(['zhixing', 'gongtong', 'bianzhi']);
const year = Number(yearArg);
if (!repo || !VALID.has(kind) || !Number.isInteger(year)) {
  console.error('用法：node check.js <repo路徑> <zhixing|gongtong|bianzhi> <年度>');
  process.exit(2);
}
const R = path.resolve(repo);
const C = require(path.join(R, 'compare.js'));
const { load } = require(path.join(R, 'tools/test_compare.js'));
const now = load(`${kind}-${year}`), old = load(`${kind}-${year - 1}`);
let bad = 0;

// 1. 點次連號（共同項目規範每節重編；第X條之Y視為附屬於第X條）
const last = {};
for (const u of now.units.filter(u => !u.head)) {
  const sec = kind === 'gongtong' ? u.path : '';
  const m = /\d+/.exec(C.arabic(u.no));
  if (!m) {
    bad++;
    console.log(`✗ 無法解析點次：${sec}${u.no}　${u.paras[0].slice(0, 30)}`);
    continue;
  }
  const n = +m[0];
  const isSubArt = u.no.includes('之');
  const prev = last[sec] || 0;
  if (isSubArt ? n !== prev : n !== prev + 1) {
    bad++;
    console.log(`✗ 點次不連號：${sec}${prev} → ${u.no}　${u.paras[0].slice(0, 30)}`);
  }
  last[sec] = n;
}
console.log('單元數', now.units.filter(u => !u.head).length, '（前一年度', old.units.filter(u => !u.head).length + '）');
if (!now.units.length) { bad++; console.log('✗ 讀不到任何點次，檢查編號格式'); }

// 2. 疑似斷行或亂碼：前一年度沒有的段落才列
const seen = new Set(old.units.flatMap(u => u.paras.map(C.key)));
for (const u of now.units) {
  u.paras.forEach((p, i) => {
    if (seen.has(C.key(p)) || u.head) return;
    const why = /[\uFFFD\uE000-\uF8FF]/.test(p) ? '亂碼' : /^[，。、；：）」]/.test(p) ? '開頭是標點' : p.length > 12 && !/[。：；，）」｜]$/.test(p) ? '結尾沒有標點' : '';
    if (why) console.log(`? ${why}：${u.no} 第${i + 1}段　…${p.slice(-40)}`);
  });
}

// 3. 與前一年度的差異
const unitLabel = u => (u.head ? u.no : kind === 'gongtong' ? u.path + u.no : kind === 'zhixing' ? `第${C.arabic(u.no)}點` : C.arabic(u.no));
for (const r of C.compare(old, now)) {
  if (r.type === 'same') continue;
  const u = r.b || r.a;
  const renamed = r.a && r.b && r.a.no !== r.b.no ? `（原${r.a.head ? r.a.no : kind === 'gongtong' ? r.a.no : C.arabic(r.a.no)}）` : '';
  console.log(`\n## ${unitLabel(u)} ${{ add: '新增', del: '刪除', edit: '修正' }[r.type]}${renamed}`);
  for (const p of C.compareParas(r.a, r.b)) {
    if (p.same) continue;
    console.log('  ' + (p.runs ? p.runs.map(([eq, a, b]) => (eq ? (a.length > 24 ? a.slice(0, 12) + '…' + a.slice(-12) : a) : (a && `[-${a}-]`) + (b && `{+${b}+}`))).join('') : p.a === null ? '+ ' + p.b : '- ' + p.a));
  }
}
process.exitCode = bad ? 1 : 0;

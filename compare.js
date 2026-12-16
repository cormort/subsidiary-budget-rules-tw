// 兩年對照：讀 fulltext/<種類>-<年度>.html，逐點配對後標出增刪。無相依套件。
const CN = '一二三四五六七八九十百零';
const RE_HEAD = new RegExp(`^(第[${CN}]+[章節]|[壹貳參肆伍陸柒捌玖拾]+、|[甲乙丙丁戊己庚辛]、)(.*)$`);
const RE_ART = new RegExp(`^(第[${CN}]+條(?:之[${CN}]+)?)(.*)$`);
const RE_PT = new RegExp(`^([${CN}]+)、(.*)$`);

// 比對時忽略全形／半形差異（１與1、％與%），顯示仍用原文
const key = s => [...s].map(c => { const k = c.normalize('NFKC'); return k.length === 1 ? k : c; }).join('');

// 中文數字轉阿拉伯數字（1–99）：第十二點 → 第12點
const arabic = s => s.replace(/[一二三四五六七八九十]+/g, c => {
  const d = x => '一二三四五六七八九'.indexOf(x) + 1;
  const [t, o] = c.includes('十') ? c.split('十') : ['', c];
  return (c.includes('十') ? d(t || '一') * 10 : 0) + (o ? d(o) : 0);
});

const isSub = no => /^[甲乙丙丁戊己庚辛]$|節$/.test(no);

/** 把一份條文的段落切成單元：章節標題（head）或點／條。第一個標題前的名稱、日期、文號另存。 */
function parse(lines, isArticle) {
  const units = [], pre = [];
  let path = [], lastPt = 0, hasPtInHead = false;
  for (const raw of lines) {
    const s = raw.replace(/\s+/g, '');
    if (!s) continue;
    let m;
    if ((m = RE_HEAD.exec(s))) {
      const no = m[1].replace('、', '');
      path = isSub(no) ? [path[0], no] : [no];
      units.push({ head: true, no, paras: [m[2].replace(/：$/, '')] });
      hasPtInHead = false;
    } else if (!units.length) {
      pre.push(s);
    } else if (isArticle && (m = RE_ART.exec(s))) {
      units.push({ head: false, no: m[1], path: path.join(''), paras: [m[2]] });
    } else if (!isArticle && (m = RE_PT.exec(s))) {
      const n = Number(arabic(m[1]));
      if ((!hasPtInHead && n === 1) || n === lastPt + 1) {
        units.push({ head: false, no: m[1], path: path.join(''), paras: [m[2]] });
        lastPt = n;
        hasPtInHead = true;
      } else {
        units[units.length - 1].paras.push(s);
      }
    } else {
      units[units.length - 1].paras.push(s);
    }
  }
  for (const u of units) u.key = key(u.paras.join(''));
  return { units, pre };
}

function grams(s) {
  const m = new Map();
  for (let i = 0; i < Math.max(1, s.length - 1); i++) {
    const g = s.slice(i, i + 2);
    m.set(g, (m.get(g) || 0) + 1);
  }
  return m;
}

function similarity(a, b, ga, gb) {
  if (a === b) return 1;
  let hit = 0;
  for (const [g, n] of ga) hit += Math.min(n, gb.get(g) || 0);
  return (2 * hit) / (Math.max(1, a.length - 1) + Math.max(1, b.length - 1));
}

/** 保持順序的最佳配對，回傳 [i|null, j|null][]。可配對的最低相似度為 min。 */
function align(A, B, min, same = () => true, altA = null, altB = null) {
  const ga = A.map(grams), gb = B.map(grams), n = A.length, m = B.length;
  const gaa = altA && altA.map(s => (s ? grams(s) : null));
  const gbb = altB && altB.map(s => (s ? grams(s) : null));
  const sim = A.map((a, i) => B.map((b, j) => {
    if (!same(i, j)) return 0;
    let s = similarity(a, b, ga[i], gb[j]);
    if (gaa && gaa[i] && gbb[j]) s = Math.max(s, similarity(altA[i], altB[j], gaa[i], gbb[j]));
    return s;
  }));
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      D[i][j] = Math.max(D[i + 1][j], D[i][j + 1], sim[i][j] >= min ? sim[i][j] + D[i + 1][j + 1] : 0);
    }
  }
  const out = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && sim[i][j] >= min && D[i][j] === sim[i][j] + D[i + 1][j + 1]) out.push([i++, j++]);
    else if (i < n && (j === m || D[i][j] === D[i + 1][j])) out.push([i++, null]);
    else out.push([null, j++]);
  }
  return { pairs: out, sim };
}

/** 逐字差異，回傳 [相同?, 左文, 右文][]。 */
function diffChars(a, b) {
  const x = [...a], y = [...b], kx = x.map(key), ky = y.map(key);
  let s = 0, e = 0;
  while (s < x.length && s < y.length && kx[s] === ky[s]) s++;
  while (e < x.length - s && e < y.length - s && kx[x.length - 1 - e] === ky[y.length - 1 - e]) e++;
  const n = x.length - s - e, m = y.length - s - e;
  const Arr = Math.max(n, m) < 65535 ? Uint16Array : Uint32Array;
  const L = Array.from({ length: n + 1 }, () => new Arr(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      L[i][j] = kx[s + i] === ky[s + j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    }
  }
  const runs = [];
  const add = (eq, p, q) => {
    const r = runs[runs.length - 1];
    if (r && r[0] === eq) { r[1] += p; r[2] += q; }
    else runs.push([eq, p, q]);
  };
  if (s) add(true, x.slice(0, s).join(''), y.slice(0, s).join(''));
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && kx[s + i] === ky[s + j]) { add(true, x[s + i], y[s + j]); i++; j++; }
    else if (j === m || (i < n && L[i + 1][j] >= L[i][j + 1])) add(false, x[s + i++], '');
    else add(false, '', y[s + j++]);
  }
  if (e) add(true, x.slice(x.length - e).join(''), y.slice(y.length - e).join(''));
  // 夾在兩處修改之間、只有一個字的相同片段併入修改，避免碎片化
  const out = [];
  runs.forEach((r, k) => {
    const eq = r[0] && !(k && k < runs.length - 1 && [...r[1]].length < 2);
    const p = out[out.length - 1];
    if (p && p[0] === eq) { p[1] += r[1]; p[2] += r[2]; }
    else out.push([eq, r[1], r[2]]);
  });
  return out;
}

/** 比對兩份條文，回傳依序的列：{type, a, b, head, moved}。type：same／edit／add／del；moved 表示移列。 */
function compare(A, B) {
  const ua = A.units, ub = B.units;
  const headTitle = u => (u.head ? key((u.paras.find(Boolean) || '').replace(/【.*$/, '')) : '');
  const { pairs, sim } = align(
    ua.map(u => u.key), ub.map(u => u.key), 0.3,
    (i, j) => ua[i].head === ub[j].head,
    ua.map(headTitle), ub.map(headTitle)
  );
  // 順序對調的點：剩下未配對者再以高相似度互配
  const left = pairs.filter(p => p[1] === null).map(p => p[0]);
  const moved = new Map();
  const used = new Set();
  for (const p of pairs) {
    if (p[0] === null && !ub[p[1]].head) {
      let best = null;
      for (const i of left) {
        if (!ua[i].head && !used.has(i) && sim[i][p[1]] >= 0.6 && (best === null || sim[i][p[1]] > sim[best][p[1]])) {
          best = i;
        }
      }
      if (best !== null) {
        moved.set(p[1], best);
        used.add(best);
      }
    }
  }
  const rows = [];
  for (const [i, j] of pairs) {
    if (j === null && used.has(i)) continue;
    const i2 = i === null && moved.has(j) ? moved.get(j) : i;
    const a = i2 === null ? null : ua[i2], b = j === null ? null : ub[j];
    const type = !a ? 'add' : !b ? 'del' : a.key === b.key ? 'same' : 'edit';
    rows.push({ type, a, b, head: (a || b).head, moved: i2 !== i });
  }
  return rows;
}

/** 一點之內的段落對照：[{same, a, b, runs}]。 */
function compareParas(a, b) {
  const pa = a ? a.paras : [], pb = b ? b.paras : [];
  return align(pa.map(key), pb.map(key), 0.3).pairs.map(([i, j]) => {
    const p = i === null ? null : pa[i], q = j === null ? null : pb[j];
    const same = p !== null && q !== null && key(p) === key(q);
    return { same, a: p, b: q, runs: p !== null && q !== null && !same ? diffChars(p, q) : null };
  });
}

if (typeof module !== 'undefined') module.exports = { arabic, parse, compare, compareParas, diffChars, key };

if (typeof document !== 'undefined') (async () => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, ...kids) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    n.append(...kids);
    return n;
  };
  const FAMILY = {
    zhixing: ['zx', '執行要點'],
    difang: ['zx', '執行要點'],
    bianzhi: ['bz', '編製辦法'],
    gongtong: ['gt', '共同項目編列作業規範'],
  };
  const status = t => { $('status').textContent = t; };
  const getDoc = async url => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`讀取 ${url} 失敗（${r.status}）`);
    return new DOMParser().parseFromString(await r.text(), 'text/html');
  };

  // 可選年度直接取自「各年度原始條文」總覽頁，新增年度後不必改這裡
  const docs = {};
  try {
    for (const a of (await getDoc('fulltext/index.html')).querySelectorAll('a.yr')) {
      const id = a.getAttribute('href').replace('.html', '');
      const [kind, y] = id.split('-');
      if (!FAMILY[kind]) continue;
      const tag = kind === 'difang' ? '（縣市版）' : kind === 'zhixing' && +y <= 106 ? '（中央版）' : '';
      docs[id] = { id, kind, year: +y, fam: FAMILY[kind][0], label: `${y}年度${tag}` };
    }
  } catch {
    status('無法載入條文清單。請從網站開啟本頁（直接開啟本機檔案時瀏覽器會擋讀取）。');
    return;
  }

  const listOf = fam => Object.values(docs)
    .filter(d => d.fam === fam)
    .sort((p, q) => p.year - q.year || (p.kind < q.kind ? 1 : -1));

  const fill = fam => {
    const L = listOf(fam);
    for (const s of [$('a'), $('b')]) s.replaceChildren(...L.map(d => new Option(d.label, d.id)));
    if (!L.length) return;
    $('b').value = L[L.length - 1].id;
    $('a').value = L[Math.max(0, L.length - 2)].id;
  };
  for (const [id, name] of new Map(Object.values(FAMILY))) $('fam').add(new Option(name, id));

  const cache = {};
  const load = id => (cache[id] ||= getDoc(`fulltext/${id}.html`)
    .then(d => parse([...d.querySelectorAll('.fulltext > *')].map(n => n.textContent), docs[id].kind === 'bianzhi'))
    .catch(e => { delete cache[id]; throw e; }));

  const unitName = (u, d) => (u.head ? u.no : d.kind === 'bianzhi' ? arabic(u.no) : d.kind === 'gongtong' ? u.path + u.no : `第${arabic(u.no)}點`);
  // 共同項目規範的項次每節重編，另附項目名稱
  const topic = (u, d) => (d.kind === 'gongtong' ? `　${u.paras[0].split(/[：，。【（]/)[0].slice(0, 20)}` : '');
  const cell = (side, label, kids) => {
    const c = el('div', `cell ${side}`, ...kids);
    c.dataset.year = label;
    if (!kids.length) c.classList.add('none');
    return c;
  };
  const renderRuns = (runs, side) => runs.map(([eq, x, y]) => {
    const s = side === 'a' ? x : y;
    return eq ? s : s ? el(side === 'a' ? 'del' : 'ins', '', s) : '';
  });
  const sideText = (p, side) => {
    const t = side === 'a' ? p.a : p.b;
    if (t === null) return [];
    if (p.same) return [t];
    if (!p.runs) return [el(side === 'a' ? 'del' : 'ins', '', t)];
    return renderRuns(p.runs, side);
  };

  let turn = 0;
  let allSkipExpanders = [];

  async function render() {
    const me = ++turn;
    const da = docs[$('a').value], db = docs[$('b').value];
    if (!da || !db) {
      status('找不到可比對的條文年度。');
      return;
    }
    const only = $('only').checked;
    const hash = `#a=${da.id}&b=${db.id}${only ? '' : '&all=1'}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);

    status('比對中…');
    $('out').replaceChildren();
    $('jump').replaceChildren();
    if ($('stats')) $('stats').replaceChildren();
    allSkipExpanders = [];
    if ($('expand-all')) $('expand-all').hidden = true;

    let A, B;
    try {
      [A, B] = await Promise.all([load(da.id), load(db.id)]);
    } catch (e) {
      if (me === turn) status(e.message);
      return;
    }
    if (me !== turn) return;

    const rows = compare(A, B), out = $('out');
    const info = (P, d) => {
      const link = el('a', '', d.label);
      link.href = `fulltext/${d.id}.html`;
      const date = P.pre.find(s => /^中華民國.*日/.test(s));
      const no = P.pre.map(s => /院授主.字第\w+號/.exec(s)).find(Boolean);
      const meta = [date && date.replace(/^中華民國/, '').replace(/日.*/, '日'), no && no[0]].filter(Boolean).join('　') || '附件未載日期文號';
      return [link, el('span', 'legend', meta)];
    };
    out.append(el('div', 'row top', el('div', 'cell', ...info(A, da)), el('div', 'cell', ...info(B, db))));

    const pts = rows.filter(r => !r.head);
    const countOf = t => pts.filter(r => r.type === t).length;
    const word = da.kind === 'bianzhi' ? '條' : da.kind === 'gongtong' ? '項' : '點';
    const renum = pts.filter(r => r.a && r.b && r.a.no !== r.b.no).length;
    const totalA = A.units.filter(u => !u.head).length;
    const totalB = B.units.filter(u => !u.head).length;
    const cEdit = countOf('edit'), cAdd = countOf('add'), cDel = countOf('del'), cSame = countOf('same');

    status(`${da.label}（${totalA}${word}）→ ${db.label}（${totalB}${word}）：` +
      `文字修正 ${cEdit}、新增 ${cAdd}、刪除 ${cDel}、未變 ${cSame}` + (renum ? `；${word}次移動 ${renum}` : '') + '。');

    if ($('stats')) {
      const mkStat = (cls, label, val) => el('span', `stat-chip ${cls}`, el('span', 'stat-label', label), el('strong', 'stat-num', String(val)));
      const chips = [
        mkStat('is-edit', '修正', cEdit),
        mkStat('is-add', '新增', cAdd),
        mkStat('is-del', '刪除', cDel),
        mkStat('is-same', '未變', cSame),
      ];
      if (renum) chips.push(mkStat('is-move', `${word}次移動`, renum));
      $('stats').append(...chips);
    }

    let heads = [], id = 0;
    const showHeads = () => heads.filter(x => !x.done).forEach(x => { out.append(x.h); x.done = true; });
    for (const r of rows) {
      const ua = r.a, ub = r.b;
      if (r.head) {
        const txtA = ua ? `${ua.no}　${ua.paras.join('')}` : '';
        const txtB = ub ? `${ub.no}　${ub.paras.join('')}` : '';
        let kidsA = txtA ? [txtA] : [], kidsB = txtB ? [txtB] : [];
        if (r.type === 'edit') {
          const runs = diffChars(txtA, txtB);
          kidsA = renderRuns(runs, 'a');
          kidsB = renderRuns(runs, 'b');
        } else if (r.type === 'del' && txtA) {
          kidsA = [el('del', '', txtA)];
        } else if (r.type === 'add' && txtB) {
          kidsB = [el('ins', '', txtB)];
        }
        const h = el('div', 'row head', cell('a', da.label, kidsA), cell('b', db.label, kidsB));
        if (r.type !== 'same') h.classList.add('chg', `is-${r.type}`);
        const lv = isSub((ub || ua).no) ? 1 : 0;
        heads = heads.filter(x => x.lv < lv);
        heads.push({ lv, h });
        if (!only || r.type !== 'same') showHeads();
        continue;
      }
      const renumbered = ua && ub && ua.no !== ub.no;
      if (only && r.type === 'same' && !r.moved) continue;
      showHeads();
      const sec = el('section', `unit ${r.type}`);
      sec.id = `u${++id}`;
      const name = ub ? unitName(ub, db) : unitName(ua, da);
      const badge = { edit: '修正', add: '新增', del: '刪除', same: '未變' }[r.type];
      const headingText = `${ua && ub && renumbered ? `${unitName(ua, da)} → ${name}` : name}${ub ? topic(ub, db) : topic(ua, da)} `;
      const title = el('h3', '', el('span', 'unit-title', headingText), el('span', `badge badge-${r.type}`, badge));
      if (r.moved) title.append(el('span', 'badge badge-move', '順序調整'));
      sec.append(title);

      let skipped = [];
      const flush = () => {
        if (!skipped.length) return;
        const list = skipped;
        skipped = [];
        const b = el('button', 'skip', `略 ${list.length} 段相同文字，點此展開`);
        b.type = 'button';
        const expand = () => b.replaceWith(...list);
        b.addEventListener('click', expand);
        allSkipExpanders.push(expand);
        sec.append(b);
      };
      for (const p of compareParas(ua, ub)) {
        if (p.a === '' && p.b === '') continue;
        const row = el('div', 'row diff-para', cell('a', da.label, sideText(p, 'a')), cell('b', db.label, sideText(p, 'b')));
        if (only && p.same) { skipped.push(row); continue; }
        flush();
        sec.append(row);
      }
      flush();
      out.append(sec);

      if (r.type !== 'same') {
        const a = el('a', `yr ${r.type}`, name);
        a.href = `#${sec.id}`;
        const previewUnit = ub || ua;
        const previewYear = ub ? db.label : da.label;
        const previewLines = [];
        let previewLen = 0;
        for (const para of previewUnit.paras) {
          if (!para) continue;
          if (previewLen + para.length > 360) {
            const leftChars = 360 - previewLen;
            previewLines.push(leftChars > 24 ? para.slice(0, leftChars) + '…' : '……');
            break;
          }
          previewLines.push(para);
          previewLen += para.length;
        }
        a.dataset.tipTitle = `${previewYear} · ${name}（${badge}）`;
        a.dataset.tipBody = previewLines.join('\n');
        a.dataset.tipHint = '點擊跳至該點';
        a.addEventListener('click', e => {
          e.preventDefault();
          sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
          sec.classList.remove('is-flash');
          void sec.offsetWidth;
          sec.classList.add('is-flash');
        });
        $('jump').append(a);
      }
    }

    if ($('expand-all') && allSkipExpanders.length) {
      $('expand-all').hidden = false;
      $('expand-all').textContent = `展開全部略過段落（${allSkipExpanders.length} 處）`;
    }

    if (da.id === db.id) {
      out.append(el('div', 'empty-state', '左右兩欄選擇了相同的年度，請切換其中一欄查看修正差異。'));
    } else if (pts.every(r => r.type === 'same')) {
      out.append(el('div', 'empty-state', '這兩份條文的實質文字內容完全相同（僅全形／半形差異不標示）。'));
    }
  }

  const fromHash = () => {
    const q = new URLSearchParams(location.hash.slice(1));
    const a = docs[q.get('a')], b = docs[q.get('b')];
    if (!a || !b || a.fam !== b.fam) return false;
    $('fam').value = a.fam;
    fill(a.fam);
    $('a').value = a.id;
    $('b').value = b.id;
    if (q.has('all')) $('only').checked = q.get('all') !== '1';
    return true;
  };

  if (!fromHash()) fill($('fam').value);
  $('fam').addEventListener('change', () => { fill($('fam').value); render(); });
  $('a').addEventListener('change', render);
  $('b').addEventListener('change', render);
  $('only').addEventListener('change', render);
  $('swap').addEventListener('click', () => {
    const t = $('a').value;
    $('a').value = $('b').value;
    $('b').value = t;
    render();
  });
  if ($('expand-all')) {
    $('expand-all').addEventListener('click', () => {
      allSkipExpanders.forEach(fn => fn());
      allSkipExpanders = [];
      $('expand-all').hidden = true;
    });
  }
  if ($('preset-prev')) {
    $('preset-prev').addEventListener('click', () => {
      const L = listOf($('fam').value);
      const curIdx = L.findIndex(d => d.id === $('b').value);
      if (curIdx > 0) {
        $('a').value = L[curIdx - 1].id;
        render();
      }
    });
  }
  addEventListener('hashchange', () => { if (fromHash()) render(); });
  render();
})();

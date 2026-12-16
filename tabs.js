// 把相鄰的幾個 h2 段落改為分頁標籤；沒有 JavaScript 時照原順序全部顯示
function makeTabs(heads, names, label, opts = {}) {
  if (!heads || !heads.length || heads.some(h => !h)) return null;
  const uid = (makeTabs._seq = (makeTabs._seq || 0) + 1);
  const bar = document.createElement('div');
  bar.className = 'tabs';
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', label);
  heads[0].before(bar);

  const stopTags = new Set(['H2', 'FOOTER', 'SCRIPT']);
  let last = bar;
  const tabs = heads.map((h, i) => {
    const p = document.createElement('div');
    p.id = `panel-${uid}-${i + 1}`;
    p.setAttribute('role', 'tabpanel');
    p.setAttribute('aria-labelledby', `tab-${uid}-${i + 1}`);
    p.dataset.tabIndex = String(i);
    let n = h;
    while (n && (n === h || (!stopTags.has(n.tagName) && !n.hasAttribute('data-tab-stop')))) {
      const next = n.nextElementSibling;
      if (n.tagName === 'HR') n.remove();
      else p.append(n);
      n = next;
    }
    last.after(p);
    last = p;

    const b = document.createElement('button');
    b.type = 'button';
    b.id = `tab-${uid}-${i + 1}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', p.id);
    b.textContent = names[i];
    bar.append(b);

    b.addEventListener('click', () => {
      show(i);
      if (h.id) history.replaceState(null, '', '#' + h.id);
      if (bar.getBoundingClientRect().top <= 64) {
        const y = p.getBoundingClientRect().top + window.scrollY - 120;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    });
    p.addEventListener('beforematch', () => show(i));
    return { b, p, h };
  });

  let active = 0;
  let allVisible = false;

  const show = k => {
    if (k < 0 || k >= tabs.length) return;
    active = k;
    allVisible = false;
    bar.classList.remove('is-all-shown');
    tabs.forEach(({ b, p }, i) => {
      const on = i === k;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on) p.removeAttribute('hidden');
      else p.setAttribute('hidden', 'until-found');
    });
    if (typeof opts.onChange === 'function') opts.onChange(k, tabs[k]);
    document.dispatchEvent(new CustomEvent('tabs:change', { detail: { index: k, id: tabs[k].h.id, bar } }));
  };

  // 搜尋跨分頁時暫時顯示全部分頁內容，清空後恢復目前分頁
  const showAll = flag => {
    allVisible = !!flag;
    bar.classList.toggle('is-all-shown', allVisible);
    if (allVisible) {
      tabs.forEach(({ p }) => p.removeAttribute('hidden'));
    } else {
      show(active);
    }
  };

  bar.addEventListener('keydown', e => {
    const idx = tabs.findIndex(x => x.b === document.activeElement);
    if (idx < 0) return;
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next < 0) return;
    e.preventDefault();
    tabs[next].b.focus();
    tabs[next].b.click();
  });

  const safeDecode = s => {
    try { return decodeURIComponent(s); } catch { return s; }
  };

  const go = hash => {
    if (!hash || hash.length < 2) return;
    const el = document.getElementById(safeDecode(hash.slice(1)));
    const k = el ? tabs.findIndex(x => x.p.contains(el)) : -1;
    if (k >= 0) {
      show(k);
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  show(0);
  go(location.hash);
  addEventListener('hashchange', () => go(location.hash));
  document.querySelectorAll('#TOC a').forEach(a => a.addEventListener('click', () => go(a.hash)));

  const api = { bar, tabs, show, showAll, get active() { return active; }, get allVisible() { return allVisible; } };
  bar._tabsApi = api;
  return api;
}

// 全站互動增強：主題切換、回到頂端、目錄高亮、修正總覽／管制性項目／原始條文搜尋篩選
(() => {
  const root = document.documentElement;
  const THEME_KEY = 'sbr-theme';

  const ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>';
  const ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  const ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';
  const ICON_UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>';

  // 1. 主題切換（淺色／深色，預設跟隨系統）
  const isDarkNow = () => {
    const t = root.getAttribute('data-theme');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return matchMedia('(prefers-color-scheme: dark)').matches;
  };

  const syncThemeBtn = btn => {
    if (!btn) return;
    const dark = isDarkNow();
    btn.innerHTML = (dark ? ICON_SUN : ICON_MOON) + `<span>${dark ? '淺色' : '深色'}</span>`;
    btn.setAttribute('aria-label', dark ? '切換為淺色模式' : '切換為深色模式');
  };

  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    syncThemeBtn(themeBtn);
    themeBtn.addEventListener('click', () => {
      const next = isDarkNow() ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem(THEME_KEY, next); } catch {}
      syncThemeBtn(themeBtn);
    });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => syncThemeBtn(themeBtn));
  }

  // 2. 浮動「回到頂端」按鈕
  const topBtn = document.createElement('button');
  topBtn.type = 'button';
  topBtn.className = 'back-to-top';
  topBtn.setAttribute('aria-label', '回到頂端');
  topBtn.title = '回到頂端';
  topBtn.innerHTML = ICON_UP;
  topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  document.body.append(topBtn);

  const onScroll = () => topBtn.classList.toggle('is-visible', window.scrollY > 360);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // 工具函式：安全清除與標示關鍵字
  const clearHighlights = scope => {
    scope.querySelectorAll('mark.hl').forEach(m => {
      m.replaceWith(document.createTextNode(m.textContent));
    });
    scope.normalize();
  };

  const highlightIn = (scope, query) => {
    const marks = [];
    if (!query) return marks;
    const q = query.toLowerCase();
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {
      acceptNode: node => {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p || ['SCRIPT', 'STYLE', 'MARK'].includes(p.tagName)) return NodeFilter.FILTER_REJECT;
        return node.nodeValue.toLowerCase().includes(q) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const text = node.nodeValue;
      const lower = text.toLowerCase();
      const frag = document.createDocumentFragment();
      let pos = 0, idx;
      while ((idx = lower.indexOf(q, pos)) !== -1) {
        if (idx > pos) frag.append(text.slice(pos, idx));
        const m = document.createElement('mark');
        m.className = 'hl';
        m.textContent = text.slice(idx, idx + query.length);
        frag.append(m);
        marks.push(m);
        pos = idx + query.length;
      }
      if (pos < text.length) frag.append(text.slice(pos));
      node.replaceWith(frag);
    }
    return marks;
  };

  // 3. 首頁增強：TOC 精簡、Scroll-spy、歷年修正表關鍵字篩選
  const safeDecode = s => { try { return decodeURIComponent(s); } catch { return s; } };
  const pageType = document.body.dataset.page || '';
  if (pageType === 'home') {
    // 攤平 pandoc TOC 最外層多餘的 H1 包裹，讓目錄層級更清爽
    const toc = document.getElementById('TOC');
    if (toc) {
      const outer = toc.querySelector(':scope > ul > li > ul');
      if (outer && toc.querySelectorAll(':scope > ul > li').length === 1) {
        toc.querySelector(':scope > ul').replaceWith(outer);
      }
      const links = [...toc.querySelectorAll('a[href^="#"]')];
      const setActiveToc = id => {
        links.forEach(a => {
          const target = safeDecode(a.getAttribute('href').slice(1));
          a.classList.toggle('is-active', target === id);
        });
      };
      document.addEventListener('tabs:change', e => {
        if (e.detail?.id) setActiveToc(e.detail.id);
      });
      const heads = links
        .map(a => document.getElementById(safeDecode(a.getAttribute('href').slice(1))))
        .filter(Boolean);
      const updateSpy = () => {
        let current = heads[0]?.id;
        for (const h of heads) {
          if (h.offsetParent === null) continue;
          if (h.getBoundingClientRect().top <= 260) current = h.id;
        }
        if (current) setActiveToc(current);
      };
      addEventListener('scroll', updateSpy, { passive: true });
      updateSpy();
    }

    // 在三種規範分頁上方插入關鍵字篩選列
    const tabBar = document.querySelector('.tabs');
    const panels = [...document.querySelectorAll('[role="tabpanel"]')];
    if (tabBar && panels.length) {
      const bar = document.createElement('div');
      bar.className = 'toolbar';
      bar.innerHTML = `
        <div class="search-box">
          ${ICON_SEARCH}
          <input type="search" class="search-input" id="home-filter" placeholder="搜尋歷年修正關鍵字（如：宣導、ESG、車輛、4,000、預警）…" aria-label="搜尋歷年修正關鍵字">
          <button type="button" class="search-clear" id="home-clear" aria-label="清除搜尋" hidden>&times;</button>
        </div>
        <span class="toolbar-status" id="home-status" role="status"></span>`;
      tabBar.before(bar);

      const input = bar.querySelector('#home-filter');
      const clearBtn = bar.querySelector('#home-clear');
      const statusEl = bar.querySelector('#home-status');
      const tabsApi = tabBar._tabsApi;

      const applyFilter = () => {
        const q = input.value.trim();
        clearBtn.hidden = !q;
        panels.forEach(p => clearHighlights(p));
        if (!q) {
          panels.forEach(p => p.querySelectorAll('tbody tr').forEach(tr => { tr.hidden = false; }));
          if (tabsApi) tabsApi.showAll(false);
          statusEl.textContent = '';
          return;
        }
        if (tabsApi) tabsApi.showAll(true);
        const ql = q.toLowerCase();
        let shown = 0, total = 0;
        panels.forEach(p => {
          let panelHits = 0;
          p.querySelectorAll('tbody tr').forEach(tr => {
            total++;
            const match = tr.textContent.toLowerCase().includes(ql);
            tr.hidden = !match;
            if (match) {
              shown++;
              panelHits++;
              highlightIn(tr, q);
            }
          });
          p.hidden = panelHits === 0;
        });
        statusEl.textContent = shown ? `跨三規範符合 ${shown} / ${total} 筆` : '查無符合的修正紀錄';
      };

      input.addEventListener('input', applyFilter);
      clearBtn.addEventListener('click', () => { input.value = ''; applyFilter(); input.focus(); });
      document.addEventListener('keydown', e => {
        if (e.key === '/' && document.activeElement !== input && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
          e.preventDefault();
          input.focus();
        }
      });
    }
  }

  // 4. 管制性項目頁增強：基金徽章分色 + 跨分類搜尋 + 適用對象篩選
  if (pageType === 'controls') {
    const classifyWho = txt => {
      if (txt.includes('地方') || txt.includes('縣市')) return 'local';
      if (txt.includes('營業')) return 'biz';
      if (txt.includes('作業') || txt.includes('大學')) return 'ops';
      if (txt.includes('業權')) return 'yq';
      if (txt.includes('政事')) return 'zs';
      if (txt.includes('特收') || txt.includes('資本') || txt.includes('債務')) return 'sp';
      return '';
    };
    document.querySelectorAll('.ctl .who').forEach(b => {
      const tag = classifyWho(b.textContent.trim());
      if (tag) b.dataset.fund = tag;
    });

    const tabBar = document.querySelector('.tabs');
    const panels = [...document.querySelectorAll('[role="tabpanel"]')];
    if (tabBar && panels.length) {
      const FILTERS = [
        { id: 'all', label: '全部基金', test: () => true },
        { id: 'biz', label: '營業基金', test: t => /營業|業權|各基金|^地方$/.test(t) },
        { id: 'ops', label: '作業基金', test: t => /作業|業權|各基金|大學|^地方$/.test(t) },
        { id: 'zs', label: '政事／債務／特收／資本', test: t => /政事|債務|特收|資本|各基金|教育發展|^地方$/.test(t) },
        { id: 'central', label: '中央適用', test: t => !/地方|縣市/.test(t) },
        { id: 'local', label: '地方適用', test: t => !/中央|國立大學/.test(t) },
      ];

      const bar = document.createElement('div');
      bar.className = 'toolbar';
      bar.innerHTML = `
        <div class="search-box">
          ${ICON_SEARCH}
          <input type="search" class="search-input" id="ctl-filter" placeholder="搜尋項目、金額或關鍵字（如：車輛、宣導、加班費、50萬）…" aria-label="搜尋管制性項目">
          <button type="button" class="search-clear" id="ctl-clear" aria-label="清除搜尋" hidden>&times;</button>
        </div>
        <div class="filter-chips" role="group" aria-label="依適用對象篩選">
          ${FILTERS.map((f, i) => `<button type="button" class="chip${i === 0 ? ' is-active' : ''}" aria-pressed="${i === 0}" data-fid="${f.id}">${f.label}</button>`).join('')}
        </div>
        <span class="toolbar-status" id="ctl-status" role="status"></span>`;
      tabBar.before(bar);

      const input = bar.querySelector('#ctl-filter');
      const clearBtn = bar.querySelector('#ctl-clear');
      const statusEl = bar.querySelector('#ctl-status');
      const chips = [...bar.querySelectorAll('.chip')];
      const tabsApi = tabBar._tabsApi;
      let activeFilter = FILTERS[0];

      const apply = () => {
        const q = input.value.trim();
        const ql = q.toLowerCase();
        const filteringFund = activeFilter.id !== 'all';
        clearBtn.hidden = !q;
        panels.forEach(p => clearHighlights(p));

        if (!q && !filteringFund) {
          panels.forEach(p => {
            p.querySelectorAll('tbody tr').forEach(tr => { tr.hidden = false; });
            p.querySelectorAll('.ctl li').forEach(li => li.classList.remove('is-dimmed'));
          });
          if (tabsApi) tabsApi.showAll(false);
          statusEl.textContent = '';
          return;
        }

        if (q && tabsApi) tabsApi.showAll(true);
        else if (!q && tabsApi) tabsApi.showAll(false);

        let matchedRows = 0, totalRows = 0;
        panels.forEach(p => {
          let panelHits = 0;
          p.querySelectorAll('tbody tr').forEach(tr => {
            totalRows++;
            let fundHit = !filteringFund;
            tr.querySelectorAll('li').forEach(li => {
              const who = li.querySelector('.who');
              if (!who) {
                li.classList.toggle('is-dimmed', false);
                return;
              }
              const ok = activeFilter.test(who.textContent.trim());
              li.classList.toggle('is-dimmed', filteringFund && !ok);
              if (ok) fundHit = true;
            });
            const textHit = !ql || tr.textContent.toLowerCase().includes(ql);
            const showRow = fundHit && textHit;
            tr.hidden = !showRow;
            if (showRow) {
              matchedRows++;
              panelHits++;
              if (q) highlightIn(tr, q);
            }
          });
          if (q) p.hidden = panelHits === 0;
        });

        if (q) {
          statusEl.textContent = matchedRows ? `跨分類符合 ${matchedRows} / ${totalRows} 項` : '查無符合的管制項目';
        } else {
          statusEl.textContent = `已突顯「${activeFilter.label}」相關規定`;
        }
      };

      input.addEventListener('input', apply);
      clearBtn.addEventListener('click', () => { input.value = ''; apply(); input.focus(); });
      chips.forEach(c => c.addEventListener('click', () => {
        chips.forEach(x => { x.classList.toggle('is-active', x === c); x.setAttribute('aria-pressed', String(x === c)); });
        activeFilter = FILTERS.find(f => f.id === c.dataset.fid) || FILTERS[0];
        apply();
      }));
      document.addEventListener('keydown', e => {
        if (e.key === '/' && document.activeElement !== input && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
          e.preventDefault();
          input.focus();
        }
      });
    }
  }

  // 5. 單一年度原始條文頁增強：章節快速跳轉、條文內搜尋（上／下筆）、字級放大
  if (pageType === 'fulltext') {
    const ft = document.querySelector('.fulltext');
    if (ft) {
      const headings = [...ft.querySelectorAll('h3, p.head')];
      const bar = document.createElement('div');
      bar.className = 'doc-toolbar';

      const jumpOpts = headings.length
        ? `<select id="doc-jump" aria-label="章節快速跳轉"><option value="">跳至章節（${headings.length} 節）…</option>${headings.map(h => `<option value="${h.id}">${h.textContent.slice(0, 28)}</option>`).join('')}</select>`
        : '';

      bar.innerHTML = `
        ${jumpOpts}
        <div class="search-box">
          ${ICON_SEARCH}
          <input type="search" class="search-input" id="doc-find" placeholder="條文內搜尋關鍵字…" aria-label="條文內搜尋">
          <button type="button" class="search-clear" id="doc-clear" aria-label="清除搜尋" hidden>&times;</button>
        </div>
        <div class="doc-nav-btns">
          <button type="button" class="mini-btn" id="doc-prev" title="上一筆" disabled>↑</button>
          <button type="button" class="mini-btn" id="doc-next" title="下一筆" disabled>↓</button>
          <span class="toolbar-status" id="doc-count" role="status"></span>
        </div>
        <button type="button" class="mini-btn" id="doc-size" aria-pressed="false" title="切換大字閱讀模式">大字</button>`;
      ft.before(bar);

      const jumpSel = bar.querySelector('#doc-jump');
      if (jumpSel) {
        jumpSel.addEventListener('change', () => {
          const target = jumpSel.value && document.getElementById(jumpSel.value);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            history.replaceState(null, '', '#' + target.id);
          }
        });
      }

      const input = bar.querySelector('#doc-find');
      const clearBtn = bar.querySelector('#doc-clear');
      const prevBtn = bar.querySelector('#doc-prev');
      const nextBtn = bar.querySelector('#doc-next');
      const countEl = bar.querySelector('#doc-count');
      const sizeBtn = bar.querySelector('#doc-size');

      let hits = [], idx = -1;
      const focusHit = k => {
        if (!hits.length) return;
        hits.forEach(m => m.classList.remove('is-current'));
        idx = (k + hits.length) % hits.length;
        const cur = hits[idx];
        cur.classList.add('is-current');
        cur.scrollIntoView({ behavior: 'smooth', block: 'center' });
        countEl.textContent = `${idx + 1} / ${hits.length}`;
      };

      const runFind = () => {
        const q = input.value.trim();
        clearBtn.hidden = !q;
        clearHighlights(ft);
        hits = q ? highlightIn(ft, q) : [];
        idx = -1;
        prevBtn.disabled = nextBtn.disabled = hits.length === 0;
        if (!q) {
          countEl.textContent = '';
        } else if (!hits.length) {
          countEl.textContent = '0 筆';
        } else {
          focusHit(0);
        }
      };

      input.addEventListener('input', runFind);
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter' && hits.length) {
          e.preventDefault();
          focusHit(e.shiftKey ? idx - 1 : idx + 1);
        }
      });
      prevBtn.addEventListener('click', () => focusHit(idx - 1));
      nextBtn.addEventListener('click', () => focusHit(idx + 1));
      clearBtn.addEventListener('click', () => { input.value = ''; runFind(); input.focus(); });

      sizeBtn.addEventListener('click', () => {
        const large = ft.classList.toggle('is-large');
        sizeBtn.setAttribute('aria-pressed', String(large));
      });
    }
  }

  // 6. 點次／條次滑鼠懸停 Tooltip（顯示完整條文預覽；支援內嵌資料、即時快取抓取與鍵盤聚焦）
  (() => {
    const tip = document.createElement('div');
    tip.className = 'ref-tooltip';
    tip.id = 'ref-tooltip';
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    tip.innerHTML = '<div class="ref-tooltip-head"><strong class="ref-tooltip-title"></strong><span class="ref-tooltip-hint"></span></div><div class="ref-tooltip-body"></div>';
    document.body.append(tip);

    const titleEl = tip.querySelector('.ref-tooltip-title');
    const hintEl = tip.querySelector('.ref-tooltip-hint');
    const bodyEl = tip.querySelector('.ref-tooltip-body');

    // 載入內嵌條文摘錄（如 controls.html，0ms 離線可用）
    const refData = new Map();
    const embedded = document.getElementById('ref-data');
    if (embedded) {
      try {
        for (const [k, v] of Object.entries(JSON.parse(embedded.textContent))) refData.set(k, v);
      } catch {}
    }

    // 動態讀取並快取 fulltext/*.html（供 index.html 歷年修正表內嵌點次連結使用）
    const docCache = new Map();
    const RE_TOP_PT = /^[一二三四五六七八九十]+、/;
    const loadRefLines = async (href, fallbackTitle) => {
      if (refData.has(href)) return refData.get(href);
      const [fileUrl, hash] = href.split('#');
      if (!fileUrl || !hash) return null;
      let docPromise = docCache.get(fileUrl);
      if (!docPromise) {
        docPromise = fetch(fileUrl)
          .then(r => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
          .then(t => new DOMParser().parseFromString(t, 'text/html'))
          .catch(() => { docCache.delete(fileUrl); return null; });
        docCache.set(fileUrl, docPromise);
      }
      const doc = await docPromise;
      if (!doc) return null;
      const start = doc.getElementById(hash);
      if (!start) return null;

      const lines = [];
      let total = 0;
      const MAX = 480;
      const isArt = start.classList.contains('art');
      const isPt = RE_TOP_PT.test(start.textContent.trim());
      let cur = start;
      while (cur && lines.length < 8) {
        const text = cur.textContent.trim();
        if (cur !== start) {
          if (cur.tagName === 'H3' || cur.classList.contains('head')) break;
          if (isArt && cur.classList.contains('art')) break;
          if (isPt && RE_TOP_PT.test(text)) break;
        }
        if (text) {
          if (total + text.length > MAX) {
            const remain = MAX - total;
            lines.push(remain > 24 ? text.slice(0, remain) + '…' : '……（點擊看完整條文）');
            break;
          }
          lines.push(text);
          total += text.length;
        }
        cur = cur.nextElementSibling;
      }
      const entry = { title: fallbackTitle || doc.querySelector('h1')?.textContent || '條文原文', lines };
      refData.set(href, entry);
      return entry;
    };

    const SEL = 'a.ref, a.ref-inline, [data-tip-body]';
    let currentTrigger = null;
    let hideTimer = null;
    let reqId = 0;

    const position = anchor => {
      const rect = anchor.getBoundingClientRect();
      const pad = 12;
      const gap = 8;
      tip.style.left = '0px';
      tip.style.top = '0px';
      const tw = tip.offsetWidth;
      const th = tip.offsetHeight;

      let left = rect.left + rect.width / 2 - tw / 2;
      left = Math.max(pad, Math.min(left, window.innerWidth - tw - pad));

      const spaceBelow = window.innerHeight - rect.bottom - pad;
      const spaceAbove = rect.top - pad;
      let top;
      if (spaceBelow >= th + gap || spaceBelow >= spaceAbove) {
        top = Math.min(rect.bottom + gap, window.innerHeight - th - pad);
      } else {
        top = Math.max(pad, rect.top - th - gap);
      }
      tip.style.left = `${Math.round(left)}px`;
      tip.style.top = `${Math.round(top)}px`;
    };

    const renderBody = (title, lines, hint) => {
      titleEl.textContent = title;
      hintEl.textContent = hint;
      bodyEl.replaceChildren(...lines.map(line => {
        const p = document.createElement('p');
        p.textContent = line;
        return p;
      }));
    };

    const showFor = async trigger => {
      clearTimeout(hideTimer);
      if (currentTrigger && currentTrigger !== trigger) {
        currentTrigger.removeAttribute('aria-describedby');
      }
      currentTrigger = trigger;
      trigger.setAttribute('aria-describedby', 'ref-tooltip');
      const myReq = ++reqId;

      if (trigger.dataset.tipBody) {
        renderBody(
          trigger.dataset.tipTitle || trigger.textContent.trim(),
          trigger.dataset.tipBody.split('\n').filter(Boolean),
          trigger.dataset.tipHint || '點擊查看'
        );
        tip.hidden = false;
        position(trigger);
        return;
      }

      const href = trigger.getAttribute('href') || '';
      const fallbackTitle = trigger.dataset.refTitle || trigger.textContent.trim();
      const cached = refData.get(href);
      if (cached) {
        renderBody(cached.title, cached.lines, '點擊看原文 ↗');
        tip.hidden = false;
        position(trigger);
        return;
      }

      renderBody(fallbackTitle, ['載入條文原文中…'], '點擊看原文 ↗');
      tip.hidden = false;
      position(trigger);

      const loaded = await loadRefLines(href, fallbackTitle);
      if (myReq !== reqId || currentTrigger !== trigger) return;
      if (loaded && loaded.lines.length) {
        renderBody(loaded.title, loaded.lines, '點擊看原文 ↗');
      } else {
        renderBody(fallbackTitle, ['無法載入預覽（請透過網站開啟或直接點擊前往條文頁）。'], '點擊看原文 ↗');
      }
      position(trigger);
    };

    const scheduleHide = (delay = 160) => {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        tip.hidden = true;
        if (currentTrigger) {
          currentTrigger.removeAttribute('aria-describedby');
          currentTrigger = null;
        }
      }, delay);
    };

    document.addEventListener('mouseover', e => {
      const tr = e.target.closest?.(SEL);
      if (!tr) return;
      if (tr === currentTrigger && !tip.hidden) {
        clearTimeout(hideTimer);
        return;
      }
      showFor(tr);
    });

    document.addEventListener('mouseout', e => {
      const tr = e.target.closest?.(SEL);
      if (!tr || tr !== currentTrigger) return;
      if (e.relatedTarget && (tr.contains(e.relatedTarget) || tip.contains(e.relatedTarget))) return;
      scheduleHide();
    });

    tip.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    tip.addEventListener('mouseleave', e => {
      if (currentTrigger && e.relatedTarget && currentTrigger.contains(e.relatedTarget)) return;
      scheduleHide(120);
    });

    document.addEventListener('focusin', e => {
      const tr = e.target.closest?.(SEL);
      if (tr) showFor(tr);
    });

    document.addEventListener('focusout', e => {
      const tr = e.target.closest?.(SEL);
      if (tr && tr === currentTrigger) scheduleHide(80);
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !tip.hidden) scheduleHide(0);
    });

    addEventListener('scroll', () => {
      if (!tip.hidden && currentTrigger) {
        const r = currentTrigger.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) scheduleHide(0);
        else position(currentTrigger);
      }
    }, { passive: true });
  })();
})();

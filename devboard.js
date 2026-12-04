/* tomten dev board: one view of both stacks (tomten = K- Backlog rows, Ragnar = B- rows), PK's Business and Life
   system to-dos, and Releases. Shared by the Ragnar app (Projects > tomten dev) and the Claude page of the same name,
   so the two can never disagree. It reads rows and stores nothing: every number is worked out from Backlog
   (Status, Release ID, Target, Done on, Added on), Releases (Date, Result) and Tasks (Status, Due, Who does it,
   Waiting on). Statuses come from System Lists > Backlog status; check C27 keeps the dates filled.
   Usage: TomtenDev.render(element, { backlog, releases, tasks, today: 'YYYY-MM-DD', launch: 'YYYY-MM-DD' }) */
(function () {
  'use strict';
  const CSS = `
.tdv{display:grid;gap:14px}
.tdv-seg{display:flex;gap:6px;flex-wrap:wrap}
.tdv-seg button{font:inherit;font-size:14px;padding:6px 14px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--fg);cursor:pointer;min-height:36px}
.tdv-seg button[aria-pressed=true]{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.tdv-head{font-family:var(--serif);font-weight:600;font-size:clamp(22px,4.4vw,28px);line-height:1.2;letter-spacing:-.01em;margin:0}
.tdv-sub{color:var(--muted);font-size:14px;margin:0}
.tdv-card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:16px}
.tdv-card h3{font-size:13px;color:var(--muted);font-weight:600;margin:0 0 10px}
.tdv-two{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}
.tdv-stack h4{font-family:var(--serif);font-weight:600;font-size:22px;margin:0 0 2px;letter-spacing:-.01em}
.tdv-big{font-family:var(--serif);font-weight:600;font-size:40px;line-height:1;font-variant-numeric:tabular-nums}
.tdv-bar{display:flex;height:22px;border-radius:6px;overflow:hidden;margin:12px 0 8px;background:var(--tint)}
.tdv-bar i{display:block;height:100%}
.tdv-key{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:13px;color:var(--muted)}
.tdv-key span{white-space:nowrap}
.tdv-key b{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.tdv-list{list-style:none;margin:0;padding:0}
.tdv-list li{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--line)}
.tdv-list li:first-child{border-top:0;padding-top:2px}
.tdv-list .g{flex:1}
.tdv-list .s{display:block;color:var(--muted);font-size:13px;margin-top:2px}
.tdv-n{flex:none;font-family:var(--serif);font-weight:600;font-size:18px;width:1.6em;color:var(--muted);font-variant-numeric:tabular-nums}
.tdv-pill{flex:none;font-size:12px;padding:2px 8px;border-radius:999px;border:1px solid var(--line);color:var(--muted);white-space:nowrap}
.tdv-pill.you{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 45%,transparent)}
.tdv-pill.bad{color:var(--bad);border-color:color-mix(in srgb,var(--bad) 45%,transparent)}
.tdv-late{color:var(--bad);font-weight:600}
.tdv-kpis{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(9em,1fr));margin-bottom:12px}
.tdv-kpi b{display:block;font-family:var(--serif);font-weight:600;font-size:26px;line-height:1.1;font-variant-numeric:tabular-nums}
.tdv-kpi span{font-size:13px;color:var(--muted)}
.tdv-days{display:grid;gap:6px}
.tdv-day{display:grid;grid-template-columns:5.8em minmax(0,1fr) 3.4em;gap:8px;align-items:center;font-size:13px}
.tdv-day .d{color:var(--muted);white-space:nowrap}
.tdv-day .r{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.tdv-pair{display:grid;gap:3px}
.tdv-pair i{display:block;height:9px;border-radius:3px;min-width:2px}
.tdv-tl{display:grid;gap:4px}
.tdv-tlrow{display:grid;grid-template-columns:minmax(0,13em) minmax(0,1fr);gap:10px;align-items:center;font-size:13px}
.tdv-tlrow .t{position:relative;height:16px;background:var(--tint);border-radius:4px}
.tdv-tlrow .t i{position:absolute;top:3px;height:10px;border-radius:3px;min-width:4px}
.tdv-tlrow .t .now,.tdv-tlrow .t .go{position:absolute;top:-2px;bottom:-2px;width:0;border-left:2px solid var(--fg)}
.tdv-tlrow .t .go{border-left:2px dashed var(--accent)}
.tdv details{border-top:1px solid var(--line);padding:8px 0}
.tdv details:first-of-type{border-top:0}
.tdv summary{cursor:pointer;font-weight:600;padding:4px 0;min-height:32px}
.tdv-ok{color:var(--ok)}
@media(max-width:600px){.tdv-tlrow{grid-template-columns:minmax(0,1fr)}.tdv-big{font-size:34px}}
`;
  // Stages, in the order work moves through them. Colours come from the host's tokens.
  const STAGES = [
    ['done', 'Done', 'var(--ok)'],
    ['test', 'Built, untested', 'color-mix(in srgb,var(--ok) 45%,var(--panel))'],
    ['doing', 'Doing', 'var(--warn)'],
    ['wait', 'Waiting', 'var(--accent)'],
    ['next', 'Up next', 'color-mix(in srgb,var(--fg) 30%,var(--panel))'],
    ['later', 'Later', 'color-mix(in srgb,var(--fg) 12%,var(--panel))'],
  ];
  const STATUS = { 'built': 'done', 'done': 'done', 'decided': 'done', 'merged': 'done', 'skipped': 'done', 'shipped': 'done',
    'built (needs test)': 'test', 'in progress': 'doing', 'done (part)': 'doing', 'waiting': 'wait', 'later': 'later',
    'proposed': 'next', 'to build': 'next' };
  const OPEN_TASK = (s) => !/^(done|skipped|handled|parked)$/i.test(String(s || '').trim());
  const DAY = 864e5;

  const el = (tag, attrs, ...kids) => {
    const n = document.createElement(tag);
    for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'text') n.textContent = v; else if (k === 'style') n.style.cssText = v; else n.setAttribute(k, v); }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : String(c));
    return n;
  };
  const dateOf = (v) => {
    const s = String(v || '').trim(); let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return m ? m[3] + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0') : '';
  };
  const ms = (d) => new Date(d + 'T12:00:00').getTime();
  const addDays = (d, n) => { const x = new Date(ms(d) + n * DAY); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const nice = (d) => d ? new Date(ms(d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  const wk = (d) => new Date(ms(d)).toLocaleDateString('en-US', { weekday: 'short' });
  const short = (t, n) => { let s = String(t || '').replace(/^['"]+/, '').split(/:\s/)[0].split(' (')[0]; n = n || 70; return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };

  function model(input) {
    const today = input.today, launch = input.launch || '2027-01-17';
    const relDate = {};
    const releases = (input.releases || []).filter((r) => /^R-\d+/.test(r['Release ID'] || '')).map((r) => {
      const o = { id: r['Release ID'].trim(), date: dateOf(r.Date), what: r['What changed'] || '', result: r.Result || '' };
      relDate[o.id] = o.date; return o;
    });
    const bad = [];
    const items = (input.backlog || []).filter((r) => /^[BK]-\d+/.test(r['Backlog ID'] || '')).map((r) => {
      const id = r['Backlog ID'].trim(), status = String(r.Status || '').trim();
      let stage = STATUS[status.toLowerCase()];
      if (!stage) { stage = 'next'; bad.push(id + ' has status "' + status + '"'); }
      const rels = (String(r['Release ID'] || '').match(/R-\d+/g) || []).map((x) => relDate[x]).filter(Boolean).sort();
      const o = { id, stack: id[0] === 'K' ? 'tomten' : 'Ragnar', idea: r.Idea || '', notes: r.Notes || '', status, stage,
        ver: r.Version || '', start: dateOf(r.Start), target: dateOf(r.Target), done: dateOf(r['Done on']), added: dateOf(r['Added on']),
        lastRel: rels[rels.length - 1] || '' };
      if (stage === 'done' && !o.done) bad.push(id + ' is ' + status + ' with no Done on');
      o.open = stage !== 'done';
      o.late = o.open && stage !== 'later' && o.target && o.target < today;
      o.launch = o.stack === 'tomten' ? o.ver === 'v1.0' : true;
      o.moved = o.done || (stage === 'test' ? o.lastRel : '');
      return o;
    });
    const tasks = (input.tasks || []).filter((t) => /^(A|PK)-/.test(t.ID || '') && /^(business|life system)$/i.test(t.Category || '') && OPEN_TASK(t.Status)).map((t) => {
      const id = t.ID.trim();
      const o = { id, stack: /^A-ragnar/i.test(id) || /^life system$/i.test(t.Category) ? 'Ragnar' : 'tomten', item: t.Item || '', status: t.Status || '',
        next: t['Next step'] || '', due: dateOf(t.Due), who: String(t['Who does it'] || '').trim(), waiting: String(t['Waiting on'] || '') };
      o.you = /^you$/i.test(o.who); o.late = o.due && o.due < today;
      return o;
    });
    // How much a to-do unblocks: Backlog rows still open that name it, plus to-dos waiting on it
    for (const t of tasks) {
      t.unblocks = items.filter((i) => i.open && (i.notes + ' ' + i.idea).includes(t.id)).length + tasks.filter((x) => x.waiting.includes(t.id)).length;
    }
    return { today, launch, items, tasks, releases, bad };
  }

  function stageBar(list) {
    const n = (k) => list.filter((i) => i.stage === k).length, tot = list.length || 1;
    const bar = el('div', { class: 'tdv-bar', role: 'img', 'aria-label': STAGES.map(([k, l]) => l + ' ' + n(k)).join(', ') },
      STAGES.filter(([k]) => n(k)).map(([k, l, c]) => el('i', { style: 'width:' + (n(k) / tot * 100) + '%;background:' + c, title: l + ': ' + n(k) })));
    const key = el('div', { class: 'tdv-key' }, STAGES.filter(([k]) => n(k)).map(([k, l, c]) => el('span', null, el('b', { style: 'background:' + c }), l + ' ' + n(k))));
    return [bar, key];
  }

  function stackCard(M, stack, list) {
    const done = list.filter((i) => i.stage === 'done').length;
    const pct = list.length ? Math.round(done / list.length * 100) : 0;
    const test = list.filter((i) => i.stage === 'test').length;
    const later = M.items.filter((i) => i.stack === stack && !i.launch).length;
    const line = stack === 'tomten'
      ? (test ? plural(test, 'item is', 'items are') + ' built but untested: the first real install proves them. ' : '') + (later ? later + ' more are planned for after launch.' : '')
      : 'Your own system, where changes land first before they ship to tomten.';
    return el('div', { class: 'tdv-card tdv-stack' },
      el('h4', { text: stack }),
      el('p', { class: 'tdv-sub', text: stack === 'tomten' ? 'Launch scope (v1.0), Jan 17' : 'Every B- row' }),
      el('div', { style: 'display:flex;align-items:baseline;gap:10px;margin-top:10px' }, el('span', { class: 'tdv-big', text: pct + '%' }), el('span', { class: 'tdv-sub', text: done + ' of ' + list.length + ' done' })),
      stageBar(list),
      el('p', { class: 'tdv-sub', style: 'margin-top:8px', text: line }));
  }

  function taskLi(t, i) {
    const sub = [t.due ? (t.late ? 'was due ' : 'due ') + nice(t.due) : '', t.unblocks ? 'unblocks ' + t.unblocks : '', t.stack].filter(Boolean).join(' · ');
    return el('li', null, el('span', { class: 'tdv-n', text: String(i + 1) }),
      el('span', { class: 'g' }, t.item, el('span', { class: 's' + (t.late ? ' tdv-late' : ''), text: sub })),
      el('span', { class: 'tdv-pill you', text: t.status }));
  }

  // One ranked queue across Backlog rows and Claude's to-dos. Late and launch-critical first, then what it unblocks.
  function queue(M, scope) {
    const t = M.today, soon = addDays(t, 3);
    const rank = (x) => (x.late ? 40 : 0) + (x.due && x.due <= soon ? 20 : 0) + (x.unblocks || 0) * 10 + (x.launch ? 10 : 0) + (x.stage === 'doing' ? 6 : x.stage === 'test' ? 4 : 0);
    const rows = M.items.filter((i) => i.open && i.stage !== 'later' && i.stage !== 'wait' && scope(i))
      .map((i) => ({ kind: 'row', id: i.id, title: short(i.idea), due: i.target, late: i.late, launch: i.launch, stage: i.stage, who: i.stage === 'test' ? 'Test' : 'Claude', stack: i.stack, unblocks: 0 }))
      .concat(M.tasks.filter((x) => !x.you && scope(x)).map((x) => ({ kind: 'todo', id: x.id, title: x.item, due: x.due, late: x.late, launch: x.stack === 'tomten', stage: 'doing', who: x.who || 'Claude', stack: x.stack, unblocks: x.unblocks })));
    return rows.sort((a, b) => rank(b) - rank(a) || String(a.due || '9').localeCompare(String(b.due || '9'))).slice(0, 8);
  }

  // Pace: per day, rows raised (Added on), rows moved to built or done, and releases shipped
  function pace(M, scope) {
    const its = M.items.filter(scope);
    const rel = M.releases.filter((r) => r.date);
    const first = [its.map((i) => i.added), its.map((i) => i.moved), rel.map((r) => r.date)].flat().filter(Boolean).sort()[0] || M.today;
    const days = [];
    for (let d = first; d <= M.today && days.length < 60; d = addDays(d, 1)) {
      days.push({ d, raised: its.filter((i) => i.added === d).length, moved: its.filter((i) => i.moved === d).length, rel: rel.filter((r) => r.date === d).length });
    }
    const window = days.slice(-7), n = window.length || 1;
    const rate = window.reduce((a, x) => a + x.moved, 0) / n, inflow = window.reduce((a, x) => a + x.raised, 0) / n;
    const undated = its.filter((i) => !i.added).length;
    return { days, rate, inflow, undated };
  }

  function paceCard(M, P, launchOpen) {
    const max = Math.max(1, ...P.days.map((x) => Math.max(x.raised, x.moved)));
    const net = P.rate - P.inflow;
    let proj = 'Not enough history to project yet.';
    if (P.rate > 0 && launchOpen) {
      const daysNeeded = net > 0 ? Math.ceil(launchOpen / net) : null;
      proj = daysNeeded ? 'At this pace, net of new rows, the open launch items clear around ' + nice(addDays(M.today, daysNeeded)) + (addDays(M.today, daysNeeded) <= M.launch ? ', before launch.' : ', after launch.') : 'New rows are arriving as fast as old ones close, so the launch list is not shrinking yet.';
    }
    return el('div', { class: 'tdv-card' },
      el('h3', { text: 'Pace, day by day' }),
      el('div', { class: 'tdv-kpis' },
        el('div', { class: 'tdv-kpi' }, el('b', { text: P.rate.toFixed(1) }), el('span', { text: 'rows built or done a day' })),
        el('div', { class: 'tdv-kpi' }, el('b', { text: P.inflow.toFixed(1) }), el('span', { text: 'new rows raised a day' })),
        el('div', { class: 'tdv-kpi' }, el('b', { text: (net >= 0 ? '+' : '') + net.toFixed(1) }), el('span', { text: 'net a day (above zero shrinks the list)' }))),
      el('div', { class: 'tdv-days' }, P.days.map((x) => el('div', { class: 'tdv-day' },
        el('span', { class: 'd', text: wk(x.d) + ' ' + nice(x.d) }),
        el('span', { class: 'tdv-pair', title: x.moved + ' moved to built or done, ' + x.raised + ' raised' },
          el('i', { style: 'width:' + (x.moved / max * 100) + '%;background:var(--ok)' }),
          el('i', { style: 'width:' + (x.raised / max * 100) + '%;background:var(--accent);opacity:.55' })),
        el('span', { class: 'r', text: x.rel ? plural(x.rel, 'rel.', 'rel.') : '' })))),
      el('div', { class: 'tdv-key', style: 'margin-top:10px' }, el('span', null, el('b', { style: 'background:var(--ok)' }), 'built or done'), el('span', null, el('b', { style: 'background:var(--accent);opacity:.55' }), 'raised'), el('span', { text: 'rel. = releases shipped' })),
      el('p', { class: 'tdv-sub', style: 'margin-top:10px', text: proj + ' Averages use the last ' + Math.min(7, P.days.length) + ' days.' + (P.undated ? ' ' + P.undated + ' older rows have no Added on and are left out of "raised".' : '') }));
  }

  function limbo(M, scope) {
    const out = [];
    for (const i of M.items.filter((x) => x.open && scope(x))) {
      if (i.late) out.push({ t: short(i.idea), s: i.id + ' · target was ' + nice(i.target), p: 'Past target', bad: true, o: 0 });
      else if (i.stage === 'test') out.push({ t: short(i.idea), s: i.id + (i.lastRel ? ' · built ' + nice(i.lastRel) : ''), p: 'Built, untested', o: 2 });
      else if (i.stage === 'doing') out.push({ t: short(i.idea), s: i.id + (i.added ? ' · open since ' + nice(i.added) : ''), p: 'In progress', o: 1 });
    }
    for (const r of M.releases) {
      if (/live once|once pk|not yet|waits on|until pk/i.test(r.result)) out.push({ t: r.id + ' · ' + short(r.what, 80), s: 'Shipped ' + nice(r.date) + ' · ' + short(r.result, 90), p: 'Not landed', o: 1 });
    }
    return out.sort((a, b) => a.o - b.o);
  }

  function timeline(M, list) {
    const dated = list.filter((i) => i.target).sort((a, b) => a.target.localeCompare(b.target));
    if (!dated.length) return el('p', { class: 'tdv-sub', text: 'No targets set.' });
    const lo = [M.today, ...dated.map((i) => i.start || i.target)].sort()[0], hi = [M.launch, ...dated.map((i) => i.target)].sort().pop();
    const span = Math.max(DAY, ms(hi) - ms(lo)), x = (d) => (ms(d) - ms(lo)) / span * 100;
    const col = Object.fromEntries(STAGES.map(([k, , c]) => [k, c]));
    return el('div', { class: 'tdv-tl' },
      el('p', { class: 'tdv-sub', text: nice(lo) + ' to ' + nice(hi) + '. Solid line today, dashed launch.' }),
      dated.map((i) => { const s = i.start || i.target, l = x(s), w = Math.max(x(i.target) - l, 1.2);
        return el('div', { class: 'tdv-tlrow', title: i.status },
          el('span', { class: i.late ? 'tdv-late' : '', text: i.id + ' ' + short(i.idea, 40) }),
          el('span', { class: 't' }, el('i', { style: 'left:' + l + '%;width:' + w + '%;background:' + col[i.stage] }), el('b', { class: 'now', style: 'left:' + x(M.today) + '%' }), el('b', { class: 'go', style: 'left:' + x(M.launch) + '%' }))); }));
  }

  function render(root, input) {
    if (!root) return;
    if (!document.getElementById('tdv-css')) document.head.append(el('style', { id: 'tdv-css', text: CSS }));
    const M = model(input);
    let view = store.get('tdv.view') || 'all';
    const draw = () => {
      const scope = (x) => view === 'all' || x.stack === view;
      const tom = M.items.filter((i) => i.stack === 'tomten' && i.launch), rag = M.items.filter((i) => i.stack === 'Ragnar');
      const taps = M.tasks.filter((t) => t.you && scope(t)).sort((a, b) => (b.late - a.late) || (b.unblocks - a.unblocks) || String(a.due || '9').localeCompare(String(b.due || '9')));
      const tomDone = tom.filter((i) => i.stage === 'done').length, tomOpen = tom.length - tomDone;
      const toLaunch = Math.round((ms(M.launch) - ms(M.today)) / DAY);
      const late = M.items.filter((i) => i.late && scope(i)).length;
      const head = 'tomten launch: ' + tomDone + ' of ' + tom.length + ' done, ' + (toLaunch > 0 ? toLaunch + ' days left' : 'launch day') + '. ' + plural(taps.length, 'thing waits', 'things wait') + ' on you' + (late ? ', ' + late + ' past target.' : '.');
      const Q = queue(M, scope), P = pace(M, scope), L = limbo(M, scope);
      const seg = el('div', { class: 'tdv-seg', role: 'group', 'aria-label': 'Stack' }, [['all', 'Both'], ['tomten', 'tomten'], ['Ragnar', 'Ragnar']].map(([k, l]) => {
        const b = el('button', { type: 'button', 'aria-pressed': String(view === k), text: l });
        b.addEventListener('click', () => { view = k; store.set('tdv.view', k); draw(); }); return b; }));
      const stages = el('div', { class: 'tdv-card' }, el('h3', { text: 'Everything, by stage' }),
        STAGES.map(([k, l]) => { const rows = M.items.filter((i) => i.stage === k && scope(i)); if (!rows.length) return null;
          return el('details', k === 'wait' ? { open: '' } : null, el('summary', { text: l + ' (' + rows.length + ')' }),
            el('ul', { class: 'tdv-list' }, rows.map((i) => el('li', null, el('span', { class: 'g' }, short(i.idea, 110), el('span', { class: 's', text: [i.id, i.status, i.target ? 'target ' + nice(i.target) : '', i.done ? 'done ' + nice(i.done) : ''].filter(Boolean).join(' · ') })))))); }));
      const health = M.bad.length
        ? el('p', { class: 'tdv-sub', text: 'Data to tidy (check C27): ' + M.bad.slice(0, 6).join('; ') + (M.bad.length > 6 ? '; and ' + (M.bad.length - 6) + ' more' : '') + '.' })
        : el('p', { class: 'tdv-sub tdv-ok', text: 'Backlog data is clean: every status is allowed and every closed row is dated.' });
      root.replaceChildren(el('div', { class: 'tdv' },
        el('p', { class: 'tdv-head', text: head }),
        seg,
        el('div', { class: 'tdv-two' }, view !== 'Ragnar' ? stackCard(M, 'tomten', tom) : null, view !== 'tomten' ? stackCard(M, 'Ragnar', rag) : null),
        el('div', { class: 'tdv-two' },
          el('div', { class: 'tdv-card' }, el('h3', { text: 'Waiting on you, most unblocking first' }),
            taps.length ? el('ul', { class: 'tdv-list' }, taps.slice(0, 8).map(taskLi)) : el('p', { class: 'tdv-sub', text: 'Nothing is waiting on you.' })),
          el('div', { class: 'tdv-card' }, el('h3', { text: 'Up next, in priority order' }),
            el('ul', { class: 'tdv-list' }, Q.map((q, i) => el('li', null, el('span', { class: 'tdv-n', text: String(i + 1) }),
              el('span', { class: 'g' }, q.title, el('span', { class: 's' + (q.late ? ' tdv-late' : ''), text: [q.id, q.due ? (q.late ? 'was due ' : 'due ') + nice(q.due) : '', q.unblocks ? 'unblocks ' + q.unblocks : '', view === 'all' ? q.stack : ''].filter(Boolean).join(' · ') })),
              el('span', { class: 'tdv-pill' + (q.late ? ' bad' : ''), text: q.who })))))),
        paceCard(M, P, view === 'Ragnar' ? rag.filter((i) => i.open).length : tomOpen),
        el('div', { class: 'tdv-card' }, el('h3', { text: 'Started, not finished' }),
          L.length ? el('ul', { class: 'tdv-list' }, L.slice(0, 14).map((x) => el('li', null, el('span', { class: 'g' }, x.t, el('span', { class: 's', text: x.s })), el('span', { class: 'tdv-pill' + (x.bad ? ' bad' : ''), text: x.p }))))
            : el('p', { class: 'tdv-sub', text: 'Nothing is half done.' }),
          L.length > 14 ? el('p', { class: 'tdv-sub', style: 'margin-top:8px', text: (L.length - 14) + ' more under Everything, by stage.' }) : null),
        view !== 'Ragnar' ? el('div', { class: 'tdv-card' }, el('h3', { text: 'tomten v1.0 timeline' }), timeline(M, tom.filter((i) => i.open))) : null,
        stages,
        health));
    };
    draw();
  }

  window.TomtenDev = { render, model };
})();

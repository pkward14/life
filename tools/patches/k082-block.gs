// ---------- move, snooze or skip a block in today's plan, then re-flow the rest of today (K-082, Ripples RP-08) ----------
// Wiring (two lines, both full-access keys only, since the Schedule is private):
//   write_: if (body.action === 'block' && m.scope === 'all') return block_(body, m);
//   read_:  out.can gets 'block' for full-access keys.
// body: { action: 'block', row: <sheet row>, date, start, name, do: 'skip' | 'later' | 'move', minutes, to: 'HH:MM' }
// Follows routines.md "Follow the day": fixed events, meals and travel never move; nothing goes into the past; later blocks
// slide along only as far as they must; a block that no longer fits today is marked, never dropped. One Change log row
// per change, with Before and After, so Undo can put it back.
const FIXED_KIND_ = /fixed|calendar|appointment|meeting|event|travel|meal|food|lunch|dinner|breakfast/i;
function hm_(s) { const t = String(s || '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?\.?m?\.?$/i); if (!t) return null; let h = +t[1] % (t[3] ? 12 : 24); if (t[3] && /p/i.test(t[3])) h += 12; return h * 60 + (+t[2]); } // '13:05', '1:05 PM', '9:00:00'
function hhmm_(n) { return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); }

function block_(b, m) {
  const sh = tab_('Private', 'Schedule');
  if (!sh) return 'no Private Schedule tab';
  const v = sh.getDataRange().getDisplayValues(), head = v[0].map((h) => String(h).trim());
  const c = (n) => head.indexOf(n);
  const cDate = c('Date'), cStart = c('Start'), cEnd = c('End'), cBlock = c('Block') !== -1 ? c('Block') : c('What to do'), cKind = c('Kind');
  if (cDate === -1 || cStart === -1 || cBlock === -1) return 'bad request';
  const today = now_('yyyy-MM-dd'), nowM = hm_(now_('HH:mm'));
  const i = Number(b.row) - 1;
  if (!(i >= 1 && i < v.length)) return 'not found';
  const r = v[i];
  // the row must still be the block the app showed, or the plan changed under the tap
  if (String(r[cDate]).slice(0, 10) !== today || String(b.date) !== today) return 'refused: only today\'s plan can be changed from the app';
  if (hm_(r[cStart]) !== hm_(b.start) || (b.name && String(r[cBlock]).indexOf(String(b.name)) !== 0)) return 'refused: the plan changed since. Pull down to refresh';
  const name = String(r[cBlock]);
  if (/\((skipped|done)[:)]/i.test(name) || /✓/.test(name)) return 'refused: that block is already done or skipped';
  const kind = cKind === -1 ? '' : String(r[cKind]);
  const what = b.do;
  const log = (row, before, after, note) => logChange_('Schedule', name, note, m, true, before, after, 'Schedule row ' + row);

  if (what === 'skip') {
    const after = name + ' (skipped)';
    sh.getRange(i + 1, cBlock + 1).setValue(safe_(after));
    log(i + 1, name, after, 'Skipped in tomten by ' + m.who + ' (' + today + ' ' + r[cStart] + ').');
    return 'ok skipped';
  }
  if (what !== 'later' && what !== 'move') return 'bad request';
  if (FIXED_KIND_.test(kind)) return 'refused: that one is at a fixed time. Change it in your calendar and tell your Claude';
  const s0 = hm_(r[cStart]), e0 = cEnd !== -1 && hm_(r[cEnd]) != null ? hm_(r[cEnd]) : s0 + 30, dur = Math.max(5, e0 - s0);
  let ns = what === 'later' ? Math.max(s0, nowM) + Math.min(240, Math.max(5, Number(b.minutes) || 15)) : hm_(b.to);
  if (ns == null) return 'bad request';
  if (ns < nowM) return 'refused: that time has already passed';

  // the rest of today, by start time
  const day = [];
  for (let j = 1; j < v.length; j++) {
    if (j === i || String(v[j][cDate]).slice(0, 10) !== today) continue;
    const s = hm_(v[j][cStart]); if (s == null) continue;
    const e = cEnd !== -1 && hm_(v[j][cEnd]) != null ? hm_(v[j][cEnd]) : s + 30;
    const nm = String(v[j][cBlock]), fixed = FIXED_KIND_.test(cKind === -1 ? '' : String(v[j][cKind]));
    const over = /\((skipped|done)[:)]/i.test(nm) || /✓/.test(nm) || e <= nowM;
    day.push({ j: j, s: s, e: e, nm: nm, fixed: fixed, over: over });
  }
  const fixed = day.filter((x) => x.fixed && !x.over).sort((a, z) => a.s - z.s);
  const clear = (s, d) => { let t = s, moved = true; while (moved) { moved = false; for (const f of fixed) if (t < f.e && t + d > f.s) { t = f.e; moved = true; } } return t; };
  ns = clear(ns, dur);
  const changes = [];
  const put = (j, s, e, sNew, nm, rename) => changes.push({ j: j, s: s, e: e, sNew: sNew, d: e - s, nm: nm, rename: rename });
  put(i, s0, e0, ns, name, name.replace(/\s*\(was \d{1,2}:\d{2}\)$/, '') + ' (was ' + hhmm_(s0) + ')');
  // flexible blocks after the new slot slide along only as far as they must
  let cursor = ns + dur;
  day.filter((x) => !x.fixed && !x.over && x.s >= ns).sort((a, z) => a.s - z.s).forEach((x) => {
    if (x.s >= cursor) { cursor = Math.max(cursor, x.e); return; }
    const d = x.e - x.s, t = clear(cursor, d);
    put(x.j, x.s, x.e, t, x.nm, null);
    cursor = t + d;
  });
  let late = 0;
  changes.forEach((ch) => {
    const fits = ch.sNew + ch.d <= 24 * 60;
    const row = ch.j + 1;
    if (!fits) { // never dropped: it stays where it was, marked, for the evening routine to carry to tomorrow
      late++;
      const after = ch.nm + ' (no time today)';
      sh.getRange(row, cBlock + 1).setValue(safe_(after));
      log(row, ch.nm, after, 'No room left today after a block moved in tomten; for tomorrow\'s plan.');
      return;
    }
    const before = hhmm_(ch.s), after = hhmm_(ch.sNew); // Start only, so Undo can put it back; End follows Start
    sh.getRange(row, cStart + 1).setValue(hhmm_(ch.sNew));
    if (cEnd !== -1) sh.getRange(row, cEnd + 1).setValue(hhmm_(ch.sNew + ch.d));
    if (ch.rename) sh.getRange(row, cBlock + 1).setValue(safe_(ch.rename));
    log(row, before, after, (ch.rename ? (what === 'later' ? 'Pushed later' : 'Moved') + ' in tomten by ' + m.who : 'Slid along to make room') + ' (' + today + (cEnd !== -1 ? ', now ends ' + hhmm_(ch.sNew + ch.d) : '') + ').');
  });
  return 'ok ' + (changes.length - late) + ' moved' + (late ? ', ' + late + ' no time today' : '');
}

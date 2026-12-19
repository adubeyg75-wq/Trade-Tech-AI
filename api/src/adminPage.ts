/**
 * The admin leads view: one static HTML page served at GET /admin. It contains no data and no secret.
 * The admin pastes ADMIN_TOKEN once; it is kept in sessionStorage (cleared when the tab closes) and sent as
 * an Authorization header to /api/admin/*. All lead text is inserted with textContent (no HTML injection).
 */
export function adminPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>Leads · Trade Tech AI admin</title>
<style>
  :root { color-scheme: dark; --bg:#05070d; --card:#0b1220; --line:rgb(148 163 184/.16); --ink:#eef0f3; --mute:#8b96a8; --gold:#f4c23d; --teal:#2dd4bf; --indigo:#818cf8; --red:#f0647a; }
  * { box-sizing: border-box; }
  body { margin:0; font:14px/1.5 system-ui, -apple-system, Segoe UI, sans-serif; background:radial-gradient(60% 40% at 50% 0%, rgb(22 99 214/.14), transparent), var(--bg); color:var(--ink); min-height:100vh; }
  header { display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:space-between; padding:20px clamp(16px,4vw,40px); border-bottom:1px solid var(--line); }
  h1 { font-size:18px; margin:0; letter-spacing:-.01em; } h1 span { color:var(--gold); }
  main { padding:24px clamp(16px,4vw,40px); }
  .row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
  input, select, button { font:inherit; color:var(--ink); background:#111a2e; border:1px solid var(--line); border-radius:10px; padding:8px 12px; }
  button { cursor:pointer; transition: transform .2s, border-color .2s; } button:hover { border-color:var(--gold); } button:active { transform:scale(.97); }
  button.primary { background:linear-gradient(135deg,#fff0a6,#f4c23d 45%,#c3850f); color:#1a1204; border:0; font-weight:600; }
  :focus-visible { outline:2px solid var(--gold); outline-offset:2px; }
  .card { background:linear-gradient(160deg, rgb(26 37 64/.55), rgb(11 18 32/.55)); border:1px solid var(--line); border-radius:16px; padding:16px; }
  .stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:12px; margin:16px 0; }
  .stat b { display:block; font-size:22px; font-variant-numeric:tabular-nums; }
  .stat small { color:var(--mute); }
  .table-wrap { overflow-x:auto; }
  table { width:100%; border-collapse:collapse; min-width:860px; }
  th, td { text-align:left; padding:10px 8px; border-bottom:1px solid var(--line); vertical-align:top; }
  th { color:var(--mute); font-weight:500; font-size:12px; }
  td.msg { max-width:320px; white-space:pre-wrap; word-break:break-word; color:#d4d8de; }
  .pill { display:inline-block; padding:2px 8px; border-radius:99px; font-size:12px; border:1px solid var(--line); }
  .pill.demo { color:var(--teal); } .pill.contact { color:var(--indigo); }
  .muted { color:var(--mute); }
  #msg { min-height:1.5em; margin-top:8px; color:var(--mute); }
  #msg.err { color:var(--red); }
  tbody tr { animation: rowin .45s cubic-bezier(.16,1,.3,1) both; animation-delay: calc(var(--i,0) * 25ms); }
  @keyframes rowin { from { opacity:0; transform:translateY(6px); } }
  @media (prefers-reduced-motion: reduce) { tbody tr { animation:none; } button { transition:none; } }
  .sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); }
</style>
</head>
<body>
<header>
  <h1>Trade Tech <span>AI</span> · leads</h1>
  <form id="auth" class="row" autocomplete="off">
    <label class="sr" for="token">Admin token</label>
    <input id="token" type="password" placeholder="Admin token" required minlength="16" />
    <button class="primary" type="submit">Unlock</button>
    <button type="button" id="lock">Lock</button>
  </form>
</header>
<main>
  <div class="row">
    <label>Kind <select id="kind"><option value="">All</option><option value="demo">Demo requests</option><option value="contact">Messages</option></select></label>
    <label>Status <select id="status"><option value="">All</option><option>new</option><option>contacted</option><option>closed</option><option>spam</option></select></label>
    <button type="button" id="refresh">Refresh</button>
    <button type="button" id="csv">Export CSV</button>
  </div>
  <p id="msg" role="status" aria-live="polite">Enter the admin token to load leads.</p>
  <div class="stats" id="stats" hidden></div>
  <div class="card table-wrap">
    <table>
      <caption class="sr">Leads, newest first</caption>
      <thead><tr><th>When</th><th>Kind</th><th>Name / email</th><th>Interest</th><th>Preferred slot</th><th>Message</th><th>Status</th></tr></thead>
      <tbody id="rows"></tbody>
    </table>
  </div>
</main>
<script>
(() => {
  const $ = (id) => document.getElementById(id);
  const KEY = 'tta-admin-token';
  let token = sessionStorage.getItem(KEY) || '';
  const msg = (t, err) => { $('msg').textContent = t; $('msg').className = err ? 'err' : ''; };
  const h = () => ({ Authorization: 'Bearer ' + token });
  const qs = () => { const p = new URLSearchParams(); if ($('kind').value) p.set('kind', $('kind').value); if ($('status').value) p.set('status', $('status').value); return p.toString(); };
  const td = (text, cls) => { const el = document.createElement('td'); if (cls) el.className = cls; el.textContent = text == null || text === '' ? '—' : String(text); return el; };
  async function load() {
    if (!token) { msg('Enter the admin token to load leads.'); return; }
    msg('Loading…');
    try {
      const r = await fetch('/api/admin/leads?' + qs(), { headers: h() });
      if (r.status === 401) { msg('That token was not accepted.', true); return; }
      if (r.status === 503) { msg('Admin is disabled on the server: set ADMIN_TOKEN.', true); return; }
      if (!r.ok) { msg('Could not load leads (' + r.status + ').', true); return; }
      const data = await r.json();
      render(data.items, data.total);
    } catch (e) { msg('Network error: is the API running?', true); }
  }
  function render(items, total) {
    const rows = $('rows'); rows.textContent = '';
    items.forEach((l, i) => {
      const tr = document.createElement('tr'); tr.style.setProperty('--i', String(Math.min(i, 30)));
      tr.append(td(new Date(l.createdAt).toLocaleString()));
      const k = td(''); k.textContent = ''; const pill = document.createElement('span'); pill.className = 'pill ' + l.kind; pill.textContent = l.kind; k.append(pill); tr.append(k);
      const who = td(l.name); const em = document.createElement('div'); em.className = 'muted'; em.textContent = l.email + (l.phone ? ' · ' + l.phone : '') + (l.company ? ' · ' + l.company : ''); who.append(em); tr.append(who);
      tr.append(td(l.interest));
      tr.append(td([l.preferredDate, l.preferredSlot, l.timezone].filter(Boolean).join(' · ')));
      tr.append(td(l.message, 'msg'));
      const st = document.createElement('td'); const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Status for lead ' + l.id);
      ['new', 'contacted', 'closed', 'spam'].forEach((s) => { const o = document.createElement('option'); o.textContent = s; o.selected = s === l.status; sel.append(o); });
      sel.addEventListener('change', async () => {
        const r = await fetch('/api/admin/leads/' + l.id, { method: 'PATCH', headers: { ...h(), 'Content-Type': 'application/json' }, body: JSON.stringify({ status: sel.value }) });
        msg(r.ok ? 'Lead ' + l.id + ' marked ' + sel.value + '.' : 'Could not update lead ' + l.id + '.', !r.ok);
      });
      st.append(sel); tr.append(st); rows.append(tr);
    });
    const demos = items.filter((l) => l.kind === 'demo').length, fresh = items.filter((l) => l.status === 'new').length;
    const stats = $('stats'); stats.hidden = false; stats.textContent = '';
    [['Matching leads', total], ['Demo requests (shown)', demos], ['Messages (shown)', items.length - demos], ['New (shown)', fresh]].forEach(([label, n]) => {
      const d = document.createElement('div'); d.className = 'card stat'; const b = document.createElement('b'); b.textContent = String(n); const s = document.createElement('small'); s.textContent = label; d.append(b, s); stats.append(d);
    });
    msg(items.length ? 'Showing ' + items.length + ' of ' + total + '.' : 'No leads yet.');
  }
  $('auth').addEventListener('submit', (e) => { e.preventDefault(); token = $('token').value.trim(); sessionStorage.setItem(KEY, token); $('token').value = ''; load(); });
  $('lock').addEventListener('click', () => { token = ''; sessionStorage.removeItem(KEY); $('rows').textContent = ''; $('stats').hidden = true; msg('Locked.'); });
  $('refresh').addEventListener('click', load); $('kind').addEventListener('change', load); $('status').addEventListener('change', load);
  $('csv').addEventListener('click', async () => {
    if (!token) return msg('Unlock first.', true);
    const r = await fetch('/api/admin/leads.csv?' + qs(), { headers: h() });
    if (!r.ok) return msg('Export failed (' + r.status + ').', true);
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = 'tradetechai-leads.csv'; a.click(); URL.revokeObjectURL(a.href);
  });
  load();
})();
</script>
</body>
</html>`;
}

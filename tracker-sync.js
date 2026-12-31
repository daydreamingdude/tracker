
const synCopy = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
const synKey = v => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length) ? "" : JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x);
const synSame = (a, b) => synKey(a) === synKey(b);
function synPair(A, X, key) {
  const left = new Map(); A.forEach((a, n) => { const k = key(a); left.has(k) ? left.get(k).push(n) : left.set(k, [n]); });
  const at = X.map(x => left.get(key(x))?.shift() ?? -1), used = new Set(at);
  if (X.length === A.length) at.forEach((n, k) => { if (n < 0 && !used.has(k)) { at[k] = k; used.add(k); } });
  return at;
}
function synFields(a, l, r, lost, where, skip = [], alt) {
  const out = {};
  for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) {
    if (skip.includes(k)) continue;
    const A = a?.[k], L = l[k], R = r[k];
    if (synSame(L, R)) { if (k in r) out[k] = R; else out[k] = L; }
    else if (a && synSame(L, A)) { if (k in r) out[k] = R; }
    else if (a && synSame(R, A)) { if (k in l) out[k] = L; }
    else if (alt?.(k, L, R) === "r") { if (k in r) out[k] = R; }
    else if (alt?.(k, L, R) === "l") { if (k in l) out[k] = L; }
    else { if (k in l) out[k] = L; else if (!a) out[k] = R; lost?.push({ ...where, field: where.field || k, kept: L, dropped: R }); }
  }
  return out;
}
function synList(A, L, R, key, lost, where) {
  A ??= []; L ??= []; R ??= [];
  const la = synPair(A, L, key), ra = synPair(A, R, key), byL = new Map(la.map((n, k) => [n, k])), done = new Set(), out = [];
  const fresh = new Map(); L.forEach((x, k) => { if (la[k] < 0) { const q = key(x); fresh.has(q) ? fresh.get(q).push(k) : fresh.set(q, [k]); } });
  const place = new Map();
  R.forEach((r, k) => {
    const n = ra[k];
    if (n < 0) { const same = fresh.get(key(r))?.shift(); if (same !== undefined) { done.add(same); place.set(same, out.length); out.push(synFields(null, L[same], r, null, where)); } else out.push(r); return; }
    if (!byL.has(n)) return;
    const i = byL.get(n); done.add(i); place.set(i, out.length); out.push(synFields(A[n], L[i], r, lost, where));
  });
  const adds = []; L.forEach((x, k) => { if (la[k] < 0 && !done.has(k)) { let p = k - 1; while (p >= 0 && !place.has(p)) p--; adds.push([k === L.length - 1 || p === L.length - 1 ? out.length : p >= 0 ? place.get(p) + 1 : 0, k, x]); } });
  adds.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([at, , x], n) => out.splice(at + n, 0, x));
  return out;
}
function synSet(A, L, R) { A = new Set(A || []); L ??= []; R ??= []; const l = new Set(L), r = new Set(R); return [...R.filter(x => l.has(x) || !A.has(x)), ...L.filter(x => !r.has(x) && !A.has(x))]; }
const SYN_LISTS = { checklist: x => String(x.text), notes: x => String(x.text) }, SYN_SETS = ["tags", "moreLinks", "linkedFiles"];
function synItem(a, l, r, lost, name, alt) {
  if (synSame(l, r)) return r;
  if (a && synSame(l, a)) return r;
  if (a && synSame(r, a)) return l;
  const where = { id: l.id, title: l.title || name }, out = synFields(a, l, r, lost, where, [...Object.keys(SYN_LISTS), ...SYN_SETS, "changed"], alt);
  for (const k in SYN_LISTS) if (Array.isArray(l[k]) || Array.isArray(r[k])) out[k] = a && synSame(l[k], a[k]) ? r[k] : a && synSame(r[k], a[k]) ? l[k] : synList(a?.[k], l[k], r[k], SYN_LISTS[k], lost, { ...where, field: k });
  for (const k of SYN_SETS) if (Array.isArray(l[k]) || Array.isArray(r[k])) out[k] = a && synSame(l[k], a[k]) ? r[k] : a && synSame(r[k], a[k]) ? l[k] : synSet(a?.[k], l[k], r[k]);
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  if (l.changed || r.changed) out.changed = [l.changed || "", r.changed || ""].sort()[1];
  return out;
}
const synAged = (k, x) => k === "items" ? oldDone(x, addDays(today(), -ARCHIVE_DAYS)) : k === "inbox" && oldMsg(x, addDays(today(), -ARCHIVE_DAYS));
const SYN_OWN = ["items", "notes", "inbox", "pins", "deleted", "mergedCopies", "save", "updated"];
function synMerge(A, L, R, extra = false, seen = null) {
  const had = (list, k, id, f, v) => list.some(d => { const i = (d[k] || []).find(x => x.id === id); return i && synSame(i[f], v); });
  const altFor = (k, id) => seen && ((f, l, r) => { const x = had(seen.r, k, id, f, l), y = had(seen.l, k, id, f, r); return x && !y ? "r" : y && !x ? "l" : ""; });
  const lost = [], gone = [], out = synFields(A, L, R, null, {}, SYN_OWN), dl = L.deleted || {}, dr = R.deleted || {};
  for (const k of ["items", "notes", "inbox"]) {
    const a = new Map((A?.[k] || []).map(x => [x.id, x])), l = new Map((L[k] || []).map(x => [x.id, x])), list = [], seen = new Set();
    const keepL = x => { const y = a.get(x.id); if (extra) return true; if (!y) return !(dr[x.id] > (x.changed || x.date || "")); if (!synSame(x, y)) return true; if (dr[x.id] || synAged(k, x)) return false; gone.push({ ...x, k }); return true; };
    for (const r of R[k] || []) {
      if (seen.has(r.id)) continue; seen.add(r.id); const y = a.get(r.id), x = l.get(r.id);
      if (x) list.push(synItem(y, x, r, lost, k, altFor(k, r.id))); else if (y ? !synSame(y, r) : !dl[r.id]) list.push(r);
    }
    for (const x of L[k] || []) if (!seen.has(x.id) && keepL(x)) list.push(x);
    out[k] = list;
  }
  out.pins = synSet(A?.pins, L.pins, R.pins);
  const here = new Set([...out.items, ...out.notes, ...out.inbox].map(x => x.id)), del = Object.fromEntries(Object.entries({ ...dr, ...dl }).filter(([id]) => !here.has(id)));
  if (Object.keys(del).length) out.deleted = del;
  const mc = [...new Set([...(R.mergedCopies || []), ...(L.mergedCopies || [])])]; if (mc.length) out.mergedCopies = mc.slice(-30);
  out.updated = [L.updated || "", R.updated || ""].sort()[1];
  return { data: out, lost, gone };
}
const synPart = d => { const { save, updated, ...x } = d; return synKey(x); };

const syn = { key: "", when: {}, ready: false, ver: 0, sent: 0, rev: null, base: "", n: 0, vv: {}, dev: "", slot: 0, known: new Map(), log: [], notes: [], err: "", timer: 0, tries: 0, since: 0, io: Promise.resolve(), busy: false, first: null, copies: 0, full: false, create: false };
const SYN_KNOWN = 20, SYN_LOG = 300, SYN_LOGMAX = 700000;
const synWho = DBX_MODE ? "iPhone" : /Win/.test(navigator.platform) ? "Windows" : /Mac/.test(navigator.platform) ? "Mac" : "computer";
const synDirty = () => syn.ver !== syn.sent;
const synStore = k => `${SK("sync")}:${syn.key}${syn.slot ? "#" + syn.slot : ""}:${k}`;
const synIn = (a, b) => Object.entries(a || {}).every(([k, n]) => (b?.[k] || 0) >= n);
const synMax = (a, b) => { const o = { ...a }; for (const [k, n] of Object.entries(b || {})) o[k] = Math.max(o[k] || 0, n); return o; };
const synSeen = R => ({ l: [...syn.known.values()], r: [...syn.known].filter(([id, d]) => id === R.save?.id || synIn(id === synOld ? {} : d.save?.n || { "?": 1 }, R.save?.n)).map(x => x[1]) });
function synBase(R) {
  const id = R.save?.id || synOld; if (syn.known.has(id)) return syn.known.get(id);
  let best = null, top = -1; for (const [v, d] of syn.known) { const n = v === synOld ? {} : d.save?.n; if (!n || !synIn(n, R.save?.n)) continue; const sum = Object.values(n).reduce((x, y) => x + y, 0); if (sum >= top) { top = sum; best = d; } }
  return best;
}
const synGet = k => { try { return JSON.parse(localStorage.getItem(synStore(k)) || "null"); } catch { return null; } };
function synPut(k, v) {
  const s = JSON.stringify(v);
  for (let n = 0; n < 8; n++) {
    try { localStorage.setItem(synStore(k), s); syn.full = false; return true; } catch {}
    if (syn.log.length > 20) { syn.log = syn.log.slice(-Math.ceil(syn.log.length / 2)); if (k !== "log") try { localStorage.setItem(synStore("log"), JSON.stringify(syn.log)); } catch {} }
    else { const hold = synHold(), old = [...syn.known.keys()].find(x => !hold.has(x)); if (old === undefined) break; synForget(old); }
  }
  syn.full = true; return false;
}
function synHold() { const last = new Map(); for (const id of syn.known.keys()) { const d = id.slice(0, id.lastIndexOf("-")); if (d !== syn.dev) { last.delete(d); last.set(d, id); } } return new Set([syn.base, ...[...last.values()].slice(-6)]); }
function synForget(id) { syn.known.delete(id); delete syn.when[id]; try { localStorage.removeItem(synStore("v:" + id)); } catch {} }
function synKeepState() { synPut("state", { rev: syn.rev, base: syn.base, n: syn.n, vv: syn.vv, dev: syn.dev, when: syn.when, known: [...syn.known.keys()], dirty: synDirty(), notes: syn.notes, at: Date.now() }); }
function synKeepData() { if (own.data) synPut("data", own.data); synKeepState(); }
function synLearn(id, d) {
  syn.known.delete(id); syn.known.set(id, d); synPut("v:" + id, d);
  syn.when[id] = Date.now();
  const hold = synHold();
  while (syn.known.size > SYN_KNOWN) {
    const k = [...syn.known.keys()], t = k.map(x => syn.when[x] || 0); let best = -1, gap = Infinity;
    for (let n = 0; n < k.length - 3; n++) { if (hold.has(k[n])) continue; const g = (t[n + 1] ?? 0) - (n ? t[n - 1] : t[n] - 36e5); if (g < gap) { gap = g; best = n; } }
    if (best < 0) break; synForget(k[best]);
  }
}
function synLoad() {
  syn.ready = true; syn.log = synGet("log") || [];
  const s = synGet("state"), d = s && synGet("data"); syn.dev = s?.dev || uid("d").slice(2); syn.n = s?.n || 0; if (!d || !Array.isArray(d.items)) return;
  syn.rev = s.rev; syn.base = s.base; syn.vv = s.vv || {}; syn.notes = s.notes || []; syn.when = s.when || {};
  for (const id of s.known || []) { const v = synGet("v:" + id); if (v) syn.known.set(id, v); }
  own.data = normalize(d); if (s.dirty) { syn.ver = 1; syn.sent = 0; }
}
function synLog(kind, rows) {
  if (!rows.length) return; const e = { id: uid("c"), t: nowIso(), kind, rows }; syn.log.push(e);
  if (syn.log.length > SYN_LOG) syn.log = syn.log.slice(-SYN_LOG);
  let s = JSON.stringify(syn.log); while (s.length > SYN_LOGMAX && syn.log.length > 5) { syn.log = syn.log.slice(Math.ceil(syn.log.length / 5)); s = JSON.stringify(syn.log); }
  synPut("log", syn.log); return e;
}
function synDiff(a, b) {
  const rows = [];
  for (const k of ["items", "notes", "inbox"]) {
    const x = new Map((a?.[k] || []).map(i => [i.id, i])), y = new Map((b[k] || []).map(i => [i.id, i]));
    for (const [id, i] of x) if (!y.has(id)) rows.push({ k, id, before: i }); else if (!synSame(i, y.get(id))) rows.push({ k, id, before: i, after: y.get(id) });
    for (const [id, i] of y) if (!x.has(id)) rows.push({ k, id, after: i });
  }
  return rows;
}

const synConflict = () => Object.assign(new Error("The file changed on another device"), { name: "ConflictError" });
const synDbxPath = () => "/" + CONFIG.ownFile;
const synFile = {
  async stat() { if (DBX_MODE) return (await dbxCall("files/get_metadata", { path: synDbxPath() })).rev; return (await (await own.dir.getFileHandle(CONFIG.ownFile)).getFile()).lastModified; },
  async read() {
    if (DBX_MODE) { const m = await dbxCall("files/get_metadata", { path: synDbxPath() }); return { rev: m.rev, text: await dbxCall("files/download", { path: "rev:" + m.rev }, "down") }; }
    for (let n = 0; ; n++) {
      const fh = await own.dir.getFileHandle(CONFIG.ownFile), f = await fh.getFile(), text = await f.text(), rev = (await (await own.dir.getFileHandle(CONFIG.ownFile)).getFile()).lastModified;
      if (rev === f.lastModified || n > 3) return { rev, text };
    }
  },
  async write(text, rev) {
    if (DBX_MODE) return (await dbxCall("files/upload", { path: synDbxPath(), mode: rev ? { ".tag": "update", update: rev } : "add", autorename: false, mute: true, strict_conflict: true }, "up", text)).rev;
    if (APP_MODE && bridge().write_if) { const r = await bridge().write_if(CONFIG.ownFile, text, rev || 0); if (r?.conflict) throw synConflict(); if (!r?.ok) throw new Error(r?.error || "Write failed"); return r.mtime; }
    let now = null; try { now = await synFile.stat(); } catch (e) { if (e.name !== "NotFoundError") throw e; }
    if ((now || 0) !== (rev || 0)) throw synConflict();
    const w = await (await own.dir.getFileHandle(CONFIG.ownFile, { create: true })).createWritable(); await w.write(text); await w.close(); return synFile.stat();
  }
};
const synOld = "before-0.22";

function synTake(R, rev) {
  const rid = R.save?.id || synOld, rn = R.save?.n || {}, L = own.data;
  if (!L) { own.data = R; own.missing = false; syn.base = rid; syn.vv = synMax(syn.vv, rn); syn.rev = rev; syn.sent = syn.ver; synLearn(rid, R); synKeepData(); return { changed: true }; }
  const older = rid !== syn.base && synIn(rn, syn.vv), A = synBase(R);
  const m = synMerge(A, L, R, false, synSeen(R)), same = synPart(m.data) === synPart(R), changed = synPart(m.data) !== synPart(L);
  if (older) { if ((!A || synPart(A) === synPart(R)) && synDiff(L, R).length) synAsk({ kind: "older", at: nowIso(), was: R.updated || "", data: R }); }
  else { syn.base = rid; syn.vv = synMax(syn.vv, rn); }
  if (m.lost.length) { const e = synLog("merge", m.lost.map(x => ({ ...x, k: "lost" }))); if (A) for (const x of m.lost) synAsk({ kind: "lost", at: e.t, ...x }); }
  if (m.gone.length) { synLog("gone", m.gone.map(({ k, ...i }) => ({ k, id: i.id, title: i.title, note: "Missing from the file, kept" }))); synAsk({ kind: "gone", at: nowIso(), items: m.gone }); }
  syn.rev = rev; if (!older) synLearn(rid, R);
  own.data = same ? R : m.data; own.missing = false; own.error = "";
  if (same) syn.sent = syn.ver; else syn.ver = syn.sent + 1;
  synKeepData(); return { changed };
}
async function synPull() {
  const { rev, text } = await synFile.read(); let R;
  try { R = JSON.parse(text); if (!R || !Array.isArray(R.items)) throw new SyntaxError("there's no list of tasks in it"); } catch (e) { throw Object.assign(new Error(CONFIG.ownFile + " can't be read right now (maybe it's still syncing): " + e.message), { name: "BadFile" }); }
  normalize(R); const r = synTake(R, rev); if (r.changed) softRender(); return r;
}
const synText = d => JSON.stringify(d, null, 2) + "\n";
async function synPush() {
  for (let turn = 0; synDirty(); turn++) {
    const ver = syn.ver, c = ++syn.n, id = syn.dev + "-" + c, n = { ...syn.vv, [syn.dev]: c }, d = { ...synCopy(own.data), save: { id, by: synWho, n } };
    for (const [x, on] of Object.entries(d.deleted || {})) if (on < addDays(today(), -120)) delete d.deleted[x];
    synLearn(id, d); synKeepState();
    let rev; const text = synText(d);
    try { rev = await synFile.write(text, syn.rev); }
    catch (e) {
      if (e.name === "NotFoundError" || (syn.rev && e.name !== "ConflictError")) throw e;
      if (turn > 6) throw e; await synPull(); continue;
    }
    syn.rev = rev; syn.base = id; syn.vv = n; syn.sent = ver; if (own.data) own.data.save = d.save; own.mod = rev; own.missing = false; syn.create = false; synKeepData();
  }
}
function synRun(job) {
  const p = syn.io.then(async () => {
    if (!own.dir || own.needsReconnect) return;
    syn.busy = true; synPaint();
    try { await job(); syn.err = ""; syn.tries = 0; syn.since = 0; own.error = ""; }
    catch (e) {
      if (e.name === "NotFoundError" && !own.data) own.missing = true;
      else if (!own.data) own.error = e.name === "BadFile" ? e.message : "Couldn't read " + CONFIG.ownFile + ": " + e.message;
      else { syn.err = e.name === "NotFoundError" ? CONFIG.ownFile + " is missing from its folder" : DBX_MODE && e instanceof TypeError ? "No connection to Dropbox" : e.message; syn.tries++; synLater(Math.min(60000, 2000 * 2 ** Math.min(syn.tries - 1, 5))); }
    } finally { syn.busy = false; synPaint(); }
  });
  syn.io = p.catch(() => {}); return p;
}
const synSync = () => synRun(async () => { if (syn.create && !syn.rev) return synPush(); if (syn.err || syn.rev === null) await synPull(); await synPush(); });
function synLater(ms) { clearTimeout(syn.timer); syn.timer = setTimeout(synSync, ms); }
const SYN_WAIT = DBX_MODE ? 900 : 150;

const synWas = { upkeep, renderHistory, restoreSnapshot, render };
mutate = function (fn, msg = "Saved") {
  queue = queue.then(() => {
    if (!own.dir || (!own.data && !own.missing)) { toast("Not saved: the file isn't connected or readable."); return; }
    const old = own.data, d = old ? synCopy(old) : emptyData(); if (!old) syn.create = true;
    try { fn(d); } catch (e) { toast("Not saved: " + e.message); return render(); }
    const rows = synDiff(old, d), del = d.deleted || {}; for (const r of rows) if (!r.after) del[r.id] = today(); else delete del[r.id];
    if (Object.keys(del).length) d.deleted = del; else delete d.deleted;
    if (old && synPart(old) === synPart(d)) { render(); const m = typeof msg === "function" ? msg() : msg; if (m) toast(m); return; }
    d.updated = nowIso(); own.data = d; own.missing = false; syn.ver++; syn.since ||= Date.now();
    synLog("change", rows); synKeepData(); synLater(SYN_WAIT);
    render(); const m = typeof msg === "function" ? msg() : msg; if (m && !(m === "Saved" && syn.err)) toast(m);
    if (syn.full) toast("This device is out of storage: keep the app open until this is saved");
  });
  return queue;
};
const synLock = n => { const was = syn.slot; syn.slot = n; const name = synStore("open"); syn.slot = was; return new Promise(res => { navigator.locks.request(name, { ifAvailable: true }, k => { if (!k) return void res(null); return new Promise(free => res(free)); }).catch(() => res(() => {})); }); };
async function synSlot() {
  if (!navigator.locks) return;
  for (let t = 0; t < 8; t++) { if (await synLock(0)) return; await new Promise(r => setTimeout(r, 100)); }
  for (let n = 1; n < 9; n++) if (await synLock(n)) { syn.slot = n; return; }
}
async function synStray() {
  if (!navigator.locks || !own.data) return; const mine = syn.slot;
  for (let n = 0; n < 9; n++) {
    if (n === mine) continue; const at = f => { syn.slot = n; try { return f(); } finally { syn.slot = mine; } };
    if (!at(() => synGet("state"))?.dirty) continue; const free = await synLock(n); if (!free) continue;
    const s = at(() => synGet("state")), D = at(() => synGet("data")), A = at(() => synGet("v:" + s.base));
    if (s.dirty && D && A) { const L = own.data, m = synMerge(A, L, normalize(D)); synLog("window", synDiff(L, m.data)); own.data = m.data; syn.ver++; synKeepData(); at(() => synPut("state", { ...s, dirty: false })); }
    free();
  }
}
loadOwn = async function () {
  if (!syn.ready) {
    let where = DBX_MODE ? "dropbox" : own.dir?.name || ""; if (APP_MODE) try { where = (await bridge().info?.())?.data || "app"; } catch { where = "app"; }
    syn.key = where; await synSlot(); synLoad(); await synStray();
  }
  const go = synRun(async () => { if (own.missing && !own.data) own.missing = false; await synPull(); await synPush(); await synCopies(); });
  syn.first ??= go;
  if (!(DBX_MODE && own.data)) await go;
};
poll = async function () {
  if (document.hidden || !own.dir || own.needsReconnect || syn.busy) return;
  await synRun(async () => { if (!own.data || await synFile.stat() !== syn.rev) { const r = await synPull(); if (r.changed) toast("Updated from file"); } await synPush(); if (Date.now() - syn.copies > (DBX_MODE ? 300000 : 60000)) await synCopies(); });
  for (const s of ro) {
    if (!s.dir || s.needsReconnect) continue;
    try { const f = await (await s.dir.getFileHandle(s.file)).getFile(); if (s.data && f.lastModified === s.mod) continue; } catch {}
    await loadRo(s); softRender();
  }
};
upkeep = async function () { await syn.first; if (synDirty()) await synSync(); return synWas.upkeep(); };
function synReplace(data, msg) { return mutate(d => { const x = normalize(synCopy(data)); for (const k of Object.keys(d)) if (!["save", "deleted", "mergedCopies"].includes(k)) delete d[k]; for (const k of Object.keys(x)) if (!["save", "deleted", "mergedCopies"].includes(k)) d[k] = x[k]; }, msg); }
restoreSnapshot = async function (name) {
  try {
    const { text } = await readText(await historyDir(), name), data = normalize(JSON.parse(text)); if (!Array.isArray(data.items)) throw new Error("no list of tasks in it");
    if (synDirty()) await synSync(); if (synDirty()) throw new Error("your latest changes aren't saved to the file yet");
    const saved = await snapshot(stamp() + "-before-restore"); hist.list = null; ui.confirm = null;
    await synReplace(data, `Restored ${name} (${data.items.length} items). Previous state saved as ${saved}`);
  } catch (e) { toast("Restore failed: " + e.message); }
};
async function synCopies() {
  syn.copies = Date.now(); const names = [], re = new RegExp("^" + fileBase().replace(/\W/g, "\\$&") + "\\b.*conflict.*\\.json$", "i");
  try { for await (const [n, h] of own.dir.entries()) if (h.kind === "file" && re.test(n)) names.push([n, h]); } catch { return; }
  for (const [n, h] of names) {
    if ((own.data.mergedCopies || []).includes(n)) continue;
    let C; try { C = normalize(JSON.parse(await (await h.getFile()).text())); if (!Array.isArray(C.items)) continue; } catch { continue; }
    const A = synBase(C), L = own.data, m = synMerge(A, L, C, true, synSeen(C));
    m.data.mergedCopies = [...new Set([...(L.mergedCopies || []), n])]; const rows = synDiff(L, m.data);
    if (m.lost.length) synLog("merge", m.lost.map(x => ({ ...x, k: "lost" })));
    synLog("copy", rows); synAsk({ kind: "copy", at: nowIso(), name: n, count: rows.length, titles: rows.filter(r => r.k === "items").map(r => (r.after || r.before).title).slice(0, 4), lost: m.lost.length });
    if (C.save?.n) { syn.vv = synMax(syn.vv, C.save.n); if (!syn.known.has(C.save.id)) synLearn(C.save.id, C); }
    own.data = m.data; syn.ver++; synKeepData(); softRender();
  }
  await synPush();
}
document.addEventListener("visibilitychange", () => { if (document.hidden && synDirty() && !syn.busy) { clearTimeout(syn.timer); synSync(); } });
window.addEventListener("pagehide", () => { if (synDirty() && !syn.busy) synSync(); });
window.addEventListener("online", () => { if (synDirty() || syn.err) synLater(50); });

const synWord = () => own.error ? "Not saving" : syn.err ? (synDirty() ? "Not uploaded yet" : "Can't check for changes") : synDirty() ? "Saving" : "Saved";
let synShown = "", synHide = 0;
function synPaint() {
  const w = synWord(), foot = document.querySelector(".side-foot .long, .side-foot .sf-t"), dot = document.querySelector(".side-foot .dot");
  if (foot) { const t = `${w} · ${CONFIG.ownFile}`; if (foot.textContent !== t) foot.textContent = t; foot.title = syn.err ? syn.err + ". Your changes are kept on this device and sent when it works again." : foot.title; } if (dot) dot.classList.toggle("bad", !!(own.error || (syn.err && synDirty())));
  if (!PHONE.matches) { document.getElementById("syn-pill")?.remove(); return; }
  const slow = synDirty() && syn.since && Date.now() - syn.since > 2500; clearTimeout(syn.slowT); if (synDirty() && !slow) syn.slowT = setTimeout(synPaint, 2600 - (Date.now() - (syn.since || Date.now())));
  const say = own.error || slow || (syn.err && synDirty()) ? w : synShown && synShown !== "Saved" && !synDirty() ? "Saved" : synShown === "Saved" ? "Saved" : ""; let p = document.getElementById("syn-pill");
  if (!say) { synShown = ""; return p?.remove(); }
  if (!p) { p = document.createElement("button"); p.id = "syn-pill"; p.type = "button"; p.setAttribute("role", "status"); p.onclick = () => { if (own.error) return toast(own.error); if (synDirty()) { toast(syn.err ? syn.err + ". Trying again" : "Sending to Dropbox"); synLater(0); } }; document.body.append(p); }
  p.textContent = say; p.classList.toggle("bad", say.startsWith("Not")); if (say !== synShown) { synShown = say; clearTimeout(synHide); if (say === "Saved") synHide = setTimeout(() => { synShown = ""; p.remove(); }, 1800); }
}
function synAsk(n) { syn.notes = [...syn.notes.filter(x => !(x.kind === n.kind && (n.kind === "older" || (n.kind === "lost" && x.id === n.id && x.field === n.field)))), n].slice(-12); setTimeout(synNote, 0); }
const SYN_FIELD = { title: "Name", status: "Status", priority: "Priority", day: "Start", due: "Due", kind: "Type", checklist: "A subtask", notes: "A note", link: "File", repeat: "Repeat", text: "Text" };
const synVal = (f, v) => v === undefined || v === null || v === "" ? (f === "kind" ? "Task" : "none") : /^\d{4}-\d\d-\d\d$/.test(v) ? parseYmd(v).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : typeof v === "string" ? (["status", "priority", "kind"].includes(f) ? tc(v) : v.length > 60 ? v.slice(0, 60) + "…" : v) : v === true ? "done" : v === false ? "not done" : "changed";
const synWhen = t => { const [d, h] = String(t).split("T"); if (!h) return ""; const x = parseYmd(d); x.setHours(+h.slice(0, 2), +h.slice(3, 5)); return (d === today() ? "" : x.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ", ") + x.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); };
function synNote() {
  let p = document.getElementById("syn-note"); const n = syn.notes[0]; if (!n || !own.data) return p?.remove();
  const b = (a, t, c = "") => `<button class="${c}" data-syn="${a}">${t}</button>`, names = l => l.map(x => `“${esc(x)}”`).join(", ");
  const [head, text, acts] = n.kind === "lost" ? ["Changed on Two Devices", `${names([n.title || "A task"])}, ${(SYN_FIELD[n.field] || cap(n.field)).toLowerCase()}: kept <b>${esc(synVal(n.field, n.kept))}</b>. The other device had <b>${esc(synVal(n.field, n.dropped))}</b>.`, (SYN_LISTS[n.field] || typeof n.dropped === "object" ? "" : b("other", "Use the Other")) + b("ok", "Keep", "yes")]
    : n.kind === "gone" ? [`${n.items.length === 1 ? "An Entry Is" : n.items.length + " Entries Are"} Missing From the File`, `${names(n.items.slice(0, 4).map(i => i.title || i.text))}${n.items.length > 4 ? ` and ${n.items.length - 4} more` : ""}. Nobody deleted ${n.items.length === 1 ? "it" : "them"} in the app, so ${n.items.length === 1 ? "it was" : "they were"} kept.`, b("drop", "Remove") + b("ok", "Keep", "yes")]
    : n.kind === "older" ? ["An Older Copy Was Saved Over Your List", `The older copy is from ${esc(synWhen(n.was) || "an unknown time")}. Your newer list was kept.`, b("old", "Use the Older Copy") + b("ok", "Keep Mine", "yes")]
    : ["Conflicted Copy Merged", `Dropbox had made a second copy of your list. ${n.count ? `${n.count} ${n.count === 1 ? "entry was" : "entries were"} updated from it${n.titles.length ? `: ${names(n.titles)}` : ""}.` : "Everything in it was already here."} The extra file can be deleted.`, b("ok", "OK", "yes")];
  if (!p) { p = document.createElement("div"); p.id = "syn-note"; p.setAttribute("role", "alertdialog"); document.body.append(p); }
  p.setAttribute("aria-label", head); p.innerHTML = `<h2>${head}${syn.notes.length > 1 ? `<small>1 of ${syn.notes.length}</small>` : ""}</h2><p>${text}</p><div>${acts}</div>`;
}
document.addEventListener("click", e => {
  const a = e.target.closest?.("[data-syn]"); if (!a) return; e.preventDefault(); e.stopPropagation();
  if (a.dataset.syn === "log") return synRestore(a.dataset.c, +a.dataset.r); if (a.dataset.syn === "more") { syn.logN = (syn.logN || 30) + 60; return render(); }
  const n = syn.notes.shift(); synKeepState(); synNote(); if (!n) return;
  if (a.dataset.syn === "other") mutate(d => { const i = findItem(d, n.id); if (i) { if (n.dropped === undefined || n.dropped === null) delete i[n.field]; else i[n.field] = n.dropped; touch(i); } }, "Changed");
  if (a.dataset.syn === "drop") mutate(d => { const x = new Set(n.items.map(i => i.id)); for (const k of ["items", "notes", "inbox"]) d[k] = d[k].filter(i => !x.has(i.id)); }, "Removed");
  if (a.dataset.syn === "old") synReplace(n.data, "Now using the older copy");
}, true);
function synRestore(c, r) {
  const x = syn.log.find(e => e.id === c)?.rows[r]; if (!x) return;
  if (x.k === "lost") return mutate(d => { const i = findItem(d, x.id); if (i && !SYN_LISTS[x.field]) { if (x.dropped === undefined || x.dropped === null) delete i[x.field]; else i[x.field] = x.dropped; touch(i); } }, "Changed back");
  return mutate(d => { const l = d[x.k] ??= [], k = l.findIndex(i => i.id === x.id), v = synCopy(x.before); if (!v) { if (k >= 0) l.splice(k, 1); } else if (k >= 0) l[k] = v; else l.push(v); }, x.before ? "Restored" : "Removed");
}
function synWhat(x) {
  if (x.note) return x.note;
  if (x.k === "lost") return `${SYN_FIELD[x.field] || cap(x.field)}: kept ${synVal(x.field, x.kept)}, dropped ${synVal(x.field, x.dropped)}`;
  if (!x.before) return "Added"; if (!x.after) return "Removed";
  const a = x.before, b = x.after, o = []; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (k !== "changed" && !synSame(a[k], b[k])) o.push(k === "checklist" ? "Subtasks" : k === "notes" ? "Notes" : SYN_FIELD[k] && !Array.isArray(a[k]) ? `${SYN_FIELD[k]}: ${synVal(k, a[k])} to ${synVal(k, b[k])}` : cap(k));
  return o.join(", ") || "Changed";
}
renderHistory = function () {
  const all = syn.log.flatMap(e => e.rows.map((x, r) => ({ e, x, r }))).reverse(), n = syn.logN || 30;
  return synWas.renderHistory() + `<h2 class="syn-h">Changes on This Device</h2>${all.length ? `<div class="fxlist">${all.slice(0, n).map(({ e, x, r }) => `<div class="fxline hist"><span class="fxrow" style="--d:0;cursor:default">${icon("clock", 15)}<span class="fxn"><b>${esc(x.title || (x.after || x.before)?.title || String((x.after || x.before)?.text || "Entry").slice(0, 60))}</b></span><span class="fxp">${esc(synWhen(e.t))} · ${esc(synWhat(x))}</span></span>${x.note || (x.k === "lost" && SYN_LISTS[x.field]) ? "" : `<button class="btn ghost small" data-syn="log" data-c="${e.id}" data-r="${r}">${x.k === "lost" ? "Use the Dropped One" : x.before ? "Restore Previous" : "Remove"}</button>`}</div>`).join("")}</div>${all.length > n ? `<button class="btn" data-syn="more">Show More</button>` : ""}` : `<p class="hint">Changes you make here are listed from now on.</p>`}`;
};
render = function () { synWas.render(); synPaint(); if (syn.notes.length || document.getElementById("syn-note")) synNote(); };
